import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';

import { notifyMemoriesChanged } from '@/db/changes';

import { pullChanges } from './pull';
import { OfflineError, pushPending } from './push';
import { createQueue } from './queue';
import { createRemote } from './remote';

// Yedeklemenin dışarıya açılan kapısı: syncNow() başlatır, useSyncState() ekranlara durumu gösterir.

export type SyncState =
  | { phase: 'idle' }
  | { phase: 'syncing'; done: number; total: number }
  | { phase: 'downloading'; done: number; total: number }
  | { phase: 'offline' }
  | { phase: 'failed' }; // beklenmeyen bir hata; ayrıntısı terminalde

let state: SyncState = { phase: 'idle' };
const listeners = new Set<() => void>();

function setState(next: SyncState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useSyncState = () => useSyncExternalStore(subscribe, () => state);

const enqueue = createQueue(({ db, ownerId }: { db: SQLiteDatabase; ownerId: string }) =>
  run(db, ownerId),
);

/** Buluttaki yenilikleri indirir, bekleyen her şeyi yükler. Zaten çalışıyorsa bitince bir kez daha bakar. */
export function syncNow(db: SQLiteDatabase, ownerId: string) {
  return enqueue({ db, ownerId });
}

async function run(db: SQLiteDatabase, ownerId: string) {
  const remote = createRemote(ownerId);
  const progress = (phase: 'syncing' | 'downloading') => (done: number, total: number) => {
    if (total === 0) return;
    setState({ phase, done, total });
    if (done > 0) notifyMemoriesChanged(); // yüklenen ya da inen anı ekranda hemen görünsün
  };
  try {
    await remote.ensureSession();
    // Önce indir: buluttaki daha yeni bir hâlin üstüne eskisini yazmayalım
    const down = await pullChanges(db, ownerId, remote, progress('downloading'));
    const up = await pushPending(db, ownerId, remote, progress('syncing'));
    if (down.downloaded + down.failed + up.uploaded + up.failed > 0) console.log('[yedek]', { down, up });
    setState({ phase: down.failed > 0 ? 'failed' : 'idle' });
  } catch (error) {
    if (error instanceof OfflineError) {
      console.log('[yedek] bağlantı yok:', error.message);
      setState({ phase: 'offline' });
    } else {
      console.error('[yedek]', error);
      setState({ phase: 'failed' });
    }
  }
  notifyMemoriesChanged();
}
