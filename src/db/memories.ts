import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyLocalEdit } from './changes';
import { withDbLock } from './lock';
import type { Emotion, LocationSource, Memory, Photo } from './types';

// Anılarla ilgili hazır sorgular. Ekranlar SQL yazmak yerine bu fonksiyonları çağırır.
// `ownerId`: giriş yapan hesap (useOwnerId()). Herkes yalnızca kendi anılarını okur.

/** Yeni anı oluştururken formdan gelen bilgiler. */
export type NewMemoryInput = {
  title: string;
  note?: string | null;
  happenedAt: Date;
  latitude?: number | null;
  longitude?: number | null;
  placeName?: string | null;
  locationSource?: LocationSource | null;
  emotion?: Emotion | null;
  photos: {
    /** Düzenlemede: zaten kayıtlı olan fotoğrafın id'si. Yeni fotoğraflarda boş. */
    id?: string;
    localUri: string;
    width?: number | null;
    height?: number | null;
    takenAt?: Date | null;
  }[];
  tags?: string[];
  people?: string[];
};

/** Silinmemiş anıların sayısı. */
export async function countMemories(db: SQLiteDatabase, ownerId: string) {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM memories WHERE user_id = ? AND deleted_at IS NULL',
    ownerId,
  );
  return row?.count ?? 0;
}

/** Listede gösterilecek anı: kapak fotoğrafının göreli yolu ve fotoğraf sayısıyla birlikte. */
export type MemoryListItem = Memory & {
  cover_path: string | null;
  photo_count: number;
};

/** Silinmemiş anılar kapak fotoğrafı ve fotoğraf sayısıyla, en yeni tarih en üstte. */
export async function listMemoriesWithCover(db: SQLiteDatabase, ownerId: string) {
  return db.getAllAsync<MemoryListItem>(
    `SELECT m.*,
       (SELECT p.local_uri FROM photos p WHERE p.memory_id = m.id ORDER BY p.sort_order LIMIT 1) AS cover_path,
       (SELECT COUNT(*) FROM photos p WHERE p.memory_id = m.id) AS photo_count
     FROM memories m
     WHERE m.user_id = ? AND m.deleted_at IS NULL
     ORDER BY m.happened_at DESC`,
    ownerId,
  );
}

/** Detay ekranı için tek bir anı: fotoğrafları (sırayla), etiketleri ve kişileriyle. */
export type MemoryDetail = Memory & {
  photos: Photo[];
  tags: string[];
  people: string[];
};

/** Tek bir anıyı bütün ayrıntılarıyla okur. Yoksa ya da silinmişse null. */
export async function getMemory(
  db: SQLiteDatabase,
  ownerId: string,
  id: string,
): Promise<MemoryDetail | null> {
  const memory = await db.getFirstAsync<Memory>(
    'SELECT * FROM memories WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    id,
    ownerId,
  );
  if (!memory) return null;

  const photos = await db.getAllAsync<Photo>(
    'SELECT * FROM photos WHERE memory_id = ? ORDER BY sort_order',
    id,
  );
  return { ...memory, photos, ...(await getNames(db, id)) };
}

/** Bir anının etiket ve kişi adları, alfabetik. */
export async function getNames(db: SQLiteDatabase, memoryId: string) {
  const [tags, people] = await Promise.all([
    db.getAllAsync<{ name: string }>(
      `SELECT t.name FROM tags t JOIN memory_tags mt ON mt.tag_id = t.id
       WHERE mt.memory_id = ? ORDER BY t.name COLLATE NOCASE`,
      memoryId,
    ),
    db.getAllAsync<{ name: string }>(
      `SELECT p.name FROM people p JOIN memory_people mp ON mp.person_id = p.id
       WHERE mp.memory_id = ? ORDER BY p.name COLLATE NOCASE`,
      memoryId,
    ),
  ]);
  return { tags: tags.map((t) => t.name), people: people.map((p) => p.name) };
}

/** Yedeklenmemiş değişiklikler (silinenler dâhil: silme bilgisi de buluta gitmeli). */
export type SyncCounts = { pending: number; error: number };

export async function countUnsynced(db: SQLiteDatabase, ownerId: string): Promise<SyncCounts> {
  const row = await db.getFirstAsync<{ pending: number | null; error: number | null }>(
    `SELECT SUM(sync_status = 'pending') AS pending, SUM(sync_status = 'error') AS error
     FROM memories WHERE user_id = ?`,
    ownerId,
  );
  return { pending: row?.pending ?? 0, error: row?.error ?? 0 };
}

/** Bu hesabın anılarında kullanılmış etiket ya da kişi adları, alfabetik. Formdaki öneriler için. */
export async function listNames(db: SQLiteDatabase, ownerId: string, table: 'tags' | 'people') {
  const [link, column] =
    table === 'tags' ? ['memory_tags', 'tag_id'] : ['memory_people', 'person_id'];
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT DISTINCT n.name FROM ${table} n
     JOIN ${link} l ON l.${column} = n.id
     JOIN memories m ON m.id = l.memory_id
     WHERE m.user_id = ? AND m.deleted_at IS NULL
     ORDER BY n.name COLLATE NOCASE`,
    ownerId,
  );
  return rows.map((row) => row.name);
}

/** Hesaplar gelmeden önce eklenmiş, henüz kimseye ait olmayan anıların sayısı. */
export async function countUnowned(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM memories WHERE user_id IS NULL AND deleted_at IS NULL',
  );
  return row?.count ?? 0;
}

/** Sahipsiz anıları bu hesaba ekler. Sonrasında başka hesaplar onları göremez. */
export async function claimUnowned(db: SQLiteDatabase, ownerId: string) {
  await withDbLock(() =>
    db.runAsync('UPDATE memories SET user_id = ? WHERE user_id IS NULL', ownerId),
  );
  notifyLocalEdit();
}

/**
 * Yeni bir anıyı fotoğrafları, etiketleri ve kişileriyle birlikte kaydeder.
 * Hepsi tek bir transaction içinde: bir yerde hata olursa hiçbiri kaydedilmez.
 * Yeni anının id'sini döndürür.
 */
export async function createMemory(db: SQLiteDatabase, ownerId: string, input: NewMemoryInput) {
  const id = randomUUID();
  const now = new Date().toISOString();

  await withDbLock(() =>
    db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO memories
        (id, user_id, title, note, happened_at, latitude, longitude, place_name, location_source, emotion,
         created_at, updated_at, sync_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        id,
        ownerId,
        input.title.trim(),
        input.note?.trim() || null,
        input.happenedAt.toISOString(),
        input.latitude ?? null,
        input.longitude ?? null,
        input.placeName ?? null,
        input.locationSource ?? null,
        input.emotion ?? null,
        now,
        now,
      );

      for (const [index, photo] of input.photos.entries()) {
        await db.runAsync(
          `INSERT INTO photos (id, memory_id, local_uri, width, height, sort_order, taken_at, created_at, sync_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
          randomUUID(),
          id,
          photo.localUri,
          photo.width ?? null,
          photo.height ?? null,
          index,
          photo.takenAt?.toISOString() ?? null,
          now,
        );
      }

      await writeNames(db, id, input);
    }),
  );

  notifyLocalEdit();
  return id;
}

/**
 * Var olan bir anıyı formdaki son hâliyle günceller (tek transaction).
 * Fotoğraflar: listede kalanların sırası güncellenir, yeniler eklenir, çıkarılanlar silinir.
 * Silinen fotoğrafların göreli yollarını döndürür; dosyalar kayıt başarılı olduktan sonra silinmeli.
 */
export async function updateMemory(db: SQLiteDatabase, id: string, input: NewMemoryInput) {
  const now = new Date().toISOString();
  let removedPaths: string[] = [];

  await withDbLock(() =>
    db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE memories SET
         title = ?, note = ?, happened_at = ?, latitude = ?, longitude = ?, place_name = ?,
         location_source = ?, emotion = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ?`,
        input.title.trim(),
        input.note?.trim() || null,
        input.happenedAt.toISOString(),
        input.latitude ?? null,
        input.longitude ?? null,
        input.placeName ?? null,
        input.locationSource ?? null,
        input.emotion ?? null,
        now,
        id,
      );

      // Formdan çıkarılan fotoğraflar
      const keepIds = new Set(input.photos.map((p) => p.id).filter(Boolean));
      const existing = await db.getAllAsync<{ id: string; local_uri: string }>(
        'SELECT id, local_uri FROM photos WHERE memory_id = ?',
        id,
      );
      const removed = existing.filter((p) => !keepIds.has(p.id));
      for (const photo of removed) {
        await db.runAsync('DELETE FROM photos WHERE id = ?', photo.id);
      }
      removedPaths = removed.map((p) => p.local_uri);

      // Kalanların yeni sırası ve yeni eklenenler
      for (const [index, photo] of input.photos.entries()) {
        if (photo.id) {
          await db.runAsync('UPDATE photos SET sort_order = ? WHERE id = ?', index, photo.id);
        } else {
          await db.runAsync(
            `INSERT INTO photos (id, memory_id, local_uri, width, height, sort_order, taken_at, created_at, sync_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
            randomUUID(),
            id,
            photo.localUri,
            photo.width ?? null,
            photo.height ?? null,
            index,
            photo.takenAt?.toISOString() ?? null,
            now,
          );
        }
      }

      await replaceNames(db, id, input);
    }),
  );

  notifyLocalEdit();
  return removedPaths;
}

/**
 * Anıyı siler. "Yumuşak silme": satır deleted_at ile işaretlenir ve hiçbir listede görünmez;
 * Gün 7'de buluttaki kopyasını da silebilmek için kayıt bir süre durur.
 * Fotoğraf dosyalarının göreli yollarını döndürür; telefonda yer kaplamasınlar diye silinmeli.
 */
export async function deleteMemory(db: SQLiteDatabase, id: string) {
  const now = new Date().toISOString();
  const photos = await db.getAllAsync<{ local_uri: string }>(
    'SELECT local_uri FROM photos WHERE memory_id = ?',
    id,
  );
  await withDbLock(() =>
    db.runAsync(
      "UPDATE memories SET deleted_at = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
      now,
      now,
      id,
    ),
  );
  notifyLocalEdit();
  return photos.map((p) => p.local_uri);
}

/** Anıyı kilitler ya da kilidini kaldırır. */
export async function setMemoryLocked(db: SQLiteDatabase, id: string, locked: boolean) {
  await withDbLock(() =>
    db.runAsync(
      "UPDATE memories SET is_locked = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
      locked ? 1 : 0,
      new Date().toISOString(),
      id,
    ),
  );
  notifyLocalEdit();
}

/** Anının etiket ve kişilerini verilenlerle değiştirir. Bir transaction içinde çağrılmalı. */
export async function replaceNames(
  db: SQLiteDatabase,
  id: string,
  names: Pick<NewMemoryInput, 'tags' | 'people'>,
) {
  await db.runAsync('DELETE FROM memory_tags WHERE memory_id = ?', id);
  await db.runAsync('DELETE FROM memory_people WHERE memory_id = ?', id);
  await writeNames(db, id, names);
}

/** Anının etiket ve kişi bağlantılarını yazar (adı olanı bulur, olmayanı oluşturur). */
async function writeNames(
  db: SQLiteDatabase,
  id: string,
  input: Pick<NewMemoryInput, 'tags' | 'people'>,
) {
  for (const name of uniqueNames(input.tags)) {
    const tagId = await findOrCreateByName(db, 'tags', name);
    await db.runAsync(
      'INSERT OR IGNORE INTO memory_tags (memory_id, tag_id) VALUES (?, ?)',
      id,
      tagId,
    );
  }
  for (const name of uniqueNames(input.people)) {
    const personId = await findOrCreateByName(db, 'people', name);
    await db.runAsync(
      'INSERT OR IGNORE INTO memory_people (memory_id, person_id) VALUES (?, ?)',
      id,
      personId,
    );
  }
}

/** Boşlukları temizler, boşları ve tekrarları (büyük/küçük harf fark etmeden) atar. */
function uniqueNames(names: string[] | undefined) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of names ?? []) {
    const name = raw.trim();
    const key = name.toLocaleLowerCase('tr');
    if (name && !seen.has(key)) {
      seen.add(key);
      result.push(name);
    }
  }
  return result;
}

/** Aynı adlı etiket ya da kişi varsa onun id'sini, yoksa yenisini oluşturup id'sini döndürür. */
async function findOrCreateByName(db: SQLiteDatabase, table: 'tags' | 'people', name: string) {
  const existing = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM ${table} WHERE name = ?`,
    name,
  );
  if (existing) return existing.id;

  const id = randomUUID();
  await db.runAsync(`INSERT INTO ${table} (id, name) VALUES (?, ?)`, id, name);
  return id;
}
