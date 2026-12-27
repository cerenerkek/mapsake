import type { SQLiteDatabase } from 'expo-sqlite';

import { withDbLock } from '@/db/lock';
import { replaceNames } from '@/db/memories';
import type { Memory, Photo } from '@/db/types';

import { OfflineError } from './push';

// Buluttan telefona: yeni telefonda bütün anıları, diğer durumlarda yalnızca buluttaki daha yeni hâlleri indirir.
// Aynı anı iki yerde değiştiyse son değiştirilen kazanır (updated_at).
// Fotoğraflar kayıttan ÖNCE iner; böylece yarıda kesilirse telefonda fotoğrafsız anı oluşmaz.

export type CloudVersion = { id: string; updated_at: string; deleted_at: string | null };
export type CloudMemory = {
  memory: Omit<Memory, 'sync_status' | 'user_id'>;
  tags: string[];
  people: string[];
  photos: Pick<Photo, 'id' | 'width' | 'height' | 'sort_order' | 'taken_at' | 'created_at'>[];
};

/** Buluttan okuma ve telefondaki dosyalar. Gerçeği remote.ts'te. */
export type Source = {
  ensureSession(): Promise<void>;
  listVersions(): Promise<CloudVersion[]>;
  fetchMemory(id: string): Promise<CloudMemory | null>;
  /** Dosyayı indirir (zaten varsa indirmez) ve göreli yolunu döndürür. */
  downloadPhoto(photoId: string): Promise<string>;
  deleteLocalFile(path: string): void;
};

export type PullResult = { downloaded: number; failed: number };

export async function pullChanges(
  db: SQLiteDatabase,
  ownerId: string,
  source: Source,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<PullResult> {
  const versions = await source.listVersions();
  const rows = await db.getAllAsync<{ id: string; updated_at: string }>(
    'SELECT id, updated_at FROM memories WHERE user_id = ?',
    ownerId,
  );
  const local = new Map(rows.map((row) => [row.id, Date.parse(row.updated_at)]));
  const wanted = versions.filter((cloud) => {
    const mine = local.get(cloud.id);
    if (mine === undefined) return !cloud.deleted_at; // silinmiş anıyı yeni telefona getirme
    return Date.parse(cloud.updated_at) > mine;
  });

  const result: PullResult = { downloaded: 0, failed: 0 };
  for (const [index, { id }] of wanted.entries()) {
    onProgress(index, wanted.length);
    await source.ensureSession();
    try {
      await pullMemory(db, ownerId, source, id);
      result.downloaded++;
    } catch (error) {
      if (error instanceof OfflineError) throw error;
      console.warn('[yedek] anı indirilemedi', id, String(error));
      result.failed++;
    }
  }
  if (wanted.length > 0) onProgress(wanted.length, wanted.length);
  return result;
}

async function pullMemory(db: SQLiteDatabase, ownerId: string, source: Source, id: string) {
  const cloud = await source.fetchMemory(id);
  if (!cloud) return;
  const { memory: m } = cloud;

  // Telefonda zaten olan fotoğrafı yeniden indirme
  const mine = new Map(
    (
      await db.getAllAsync<{ id: string; local_uri: string }>(
        'SELECT id, local_uri FROM photos WHERE memory_id = ?',
        id,
      )
    ).map((p) => [p.id, p.local_uri]),
  );
  const paths = new Map<string, string>();
  for (const photo of m.deleted_at ? [] : cloud.photos) {
    paths.set(photo.id, mine.get(photo.id) ?? (await source.downloadPhoto(photo.id)));
  }

  let removed: string[] = [];
  await withDbLock(() =>
    db.withTransactionAsync(async () => {
      // İndirme sürerken kullanıcı anıyı değiştirdiyse onun değişikliğine dokunma
      const now = await db.getFirstAsync<{ updated_at: string }>(
        'SELECT updated_at FROM memories WHERE id = ?',
        id,
      );
      if (now && Date.parse(now.updated_at) >= Date.parse(m.updated_at)) return;

      await db.runAsync(
        `INSERT INTO memories
          (id, user_id, title, note, happened_at, latitude, longitude, place_name, location_source,
           emotion, is_locked, album, created_at, updated_at, deleted_at, sync_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
         ON CONFLICT (id) DO UPDATE SET
           title = excluded.title, note = excluded.note, happened_at = excluded.happened_at,
           latitude = excluded.latitude, longitude = excluded.longitude,
           place_name = excluded.place_name, location_source = excluded.location_source,
           emotion = excluded.emotion, is_locked = excluded.is_locked,
           album = excluded.album, updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at, sync_status = 'synced'`,
        id,
        ownerId,
        m.title,
        m.note,
        m.happened_at,
        m.latitude,
        m.longitude,
        m.place_name,
        m.location_source,
        m.emotion,
        m.is_locked,
        m.album,
        m.created_at,
        m.updated_at,
        m.deleted_at,
      );

      const before = await db.getAllAsync<{ id: string; local_uri: string }>(
        'SELECT id, local_uri FROM photos WHERE memory_id = ?',
        id,
      );
      const gone = before.filter((p) => !paths.has(p.id));
      for (const photo of gone) await db.runAsync('DELETE FROM photos WHERE id = ?', photo.id);
      removed = gone.map((p) => p.local_uri);

      for (const photo of cloud.photos) {
        const path = paths.get(photo.id);
        if (!path) continue;
        await db.runAsync(
          `INSERT INTO photos
            (id, memory_id, local_uri, width, height, sort_order, taken_at, created_at, sync_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'synced')
           ON CONFLICT (id) DO UPDATE SET sort_order = excluded.sort_order, sync_status = 'synced'`,
          photo.id,
          id,
          path,
          photo.width,
          photo.height,
          photo.sort_order,
          photo.taken_at,
          photo.created_at,
        );
      }
      await replaceNames(db, id, cloud);
    }),
  );
  removed.forEach((path) => source.deleteLocalFile(path));
}
