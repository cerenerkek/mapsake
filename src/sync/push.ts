import type { SQLiteDatabase } from 'expo-sqlite';

import { withDbLock } from '@/db/lock';
import { getNames } from '@/db/memories';
import type { Memory, Photo } from '@/db/types';

// Telefondan buluta: bekleyen anıları sırayla yükler. Kesilirse bir sonraki çalışmada kaldığı yerden sürer.
//
// Her anı için sıra önemlidir:
//   1) anının kendisi  2) eksik fotoğraf dosyaları  3) fotoğraf kayıtları
//   4) telefonda artık olmayan fotoğrafları buluttan silme  5) telefonda "yüklendi" işareti
// Her adım tekrar yapılabilir: aynı kayıt ikinci kez gönderilirse yenisi oluşmaz, üstüne yazılır.

/** Bağlantı yok ya da oturum yenilenemedi: hata sayılmaz, sonra yeniden denenir. */
export class OfflineError extends Error {}

export type MemorySnapshot = { memory: Memory; photos: Photo[]; tags: string[]; people: string[] };

/** Buluta yapılan işlemler. Gerçeği remote.ts'te; testlerde sahtesi kullanılır. */
export type Remote = {
  /** Oturum hâlâ bu hesaba ait mi? Değilse OfflineError. */
  ensureSession(): Promise<void>;
  saveMemory(snapshot: MemorySnapshot): Promise<void>;
  uploadPhotoFile(photo: Photo): Promise<void>;
  savePhotos(photos: Photo[]): Promise<void>;
  listPhotoIds(memoryId: string): Promise<string[]>;
  deletePhotos(photoIds: string[]): Promise<void>;
};

export type PushResult = { uploaded: number; failed: number };

export async function pushPending(
  db: SQLiteDatabase,
  ownerId: string,
  remote: Remote,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<PushResult> {
  const rows = await db.getAllAsync<{ id: string }>(
    "SELECT id FROM memories WHERE user_id = ? AND sync_status <> 'synced' ORDER BY created_at",
    ownerId,
  );
  const result: PushResult = { uploaded: 0, failed: 0 };

  for (const [index, { id }] of rows.entries()) {
    onProgress(index, rows.length);
    await remote.ensureSession();
    const snapshot = await withDbLock(() => readSnapshot(db, id));
    if (!snapshot) continue;
    try {
      await pushMemory(db, remote, snapshot);
      result.uploaded++;
    } catch (error) {
      if (error instanceof OfflineError) throw error; // bağlantı yoksa diğerlerini denemenin anlamı yok
      console.warn('[yedek] anı yüklenemedi', id, String(error));
      await mark(db, snapshot.memory, 'error');
      result.failed++;
    }
  }
  onProgress(rows.length, rows.length);
  return result;
}

async function readSnapshot(db: SQLiteDatabase, id: string): Promise<MemorySnapshot | null> {
  const memory = await db.getFirstAsync<Memory>('SELECT * FROM memories WHERE id = ?', id);
  if (!memory) return null;
  const photos = await db.getAllAsync<Photo>(
    'SELECT * FROM photos WHERE memory_id = ? ORDER BY sort_order',
    id,
  );
  return { memory, photos, ...(await getNames(db, id)) };
}

async function pushMemory(db: SQLiteDatabase, remote: Remote, snapshot: MemorySnapshot) {
  const { memory } = snapshot;
  // Silinen anının fotoğrafları buluttan da kalkar; geriye yalnızca "silindi" bilgisi kalır
  const photos = memory.deleted_at ? [] : snapshot.photos;

  await remote.saveMemory(snapshot);

  for (const photo of photos) {
    if (photo.sync_status === 'synced') continue;
    await remote.uploadPhotoFile(photo);
    await withDbLock(() =>
      db.runAsync("UPDATE photos SET sync_status = 'synced' WHERE id = ?", photo.id),
    );
  }
  if (photos.length > 0) await remote.savePhotos(photos);

  const localIds = new Set(photos.map((p) => p.id));
  const extra = (await remote.listPhotoIds(memory.id)).filter((id) => !localIds.has(id));
  if (extra.length > 0) await remote.deletePhotos(extra);

  await mark(db, memory, 'synced');
}

/** Durumu yazar; ama anı yükleme sırasında değiştiyse dokunmaz, yeni hâli "bekliyor" kalır. */
function mark(db: SQLiteDatabase, memory: Memory, status: 'synced' | 'error') {
  return withDbLock(() =>
    db.runAsync(
      'UPDATE memories SET sync_status = ? WHERE id = ? AND updated_at = ?',
      status,
      memory.id,
      memory.updated_at,
    ),
  );
}
