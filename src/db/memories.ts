import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Emotion, LocationSource, Memory } from './types';

// Anılarla ilgili hazır sorgular. Ekranlar SQL yazmak yerine bu fonksiyonları çağırır.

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
    localUri: string;
    width?: number | null;
    height?: number | null;
    takenAt?: Date | null;
  }[];
  tags?: string[];
  people?: string[];
};

/** Silinmemiş anıların sayısı. */
export async function countMemories(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM memories WHERE deleted_at IS NULL',
  );
  return row?.count ?? 0;
}

/** Silinmemiş anılar, en yeni tarih en üstte. */
export async function listMemories(db: SQLiteDatabase) {
  return db.getAllAsync<Memory>(
    'SELECT * FROM memories WHERE deleted_at IS NULL ORDER BY happened_at DESC',
  );
}

/** Listede gösterilecek anı: kapak fotoğrafının göreli yolu ve fotoğraf sayısıyla birlikte. */
export type MemoryListItem = Memory & {
  cover_path: string | null;
  photo_count: number;
};

/** Silinmemiş anılar kapak fotoğrafı ve fotoğraf sayısıyla, en yeni tarih en üstte. */
export async function listMemoriesWithCover(db: SQLiteDatabase) {
  return db.getAllAsync<MemoryListItem>(
    `SELECT m.*,
       (SELECT p.local_uri FROM photos p WHERE p.memory_id = m.id ORDER BY p.sort_order LIMIT 1) AS cover_path,
       (SELECT COUNT(*) FROM photos p WHERE p.memory_id = m.id) AS photo_count
     FROM memories m
     WHERE m.deleted_at IS NULL
     ORDER BY m.happened_at DESC`,
  );
}

/** Daha önce kullanılmış tüm etiket ya da kişi adları, alfabetik. Formdaki öneriler için. */
export async function listNames(db: SQLiteDatabase, table: 'tags' | 'people') {
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM ${table} ORDER BY name COLLATE NOCASE`,
  );
  return rows.map((row) => row.name);
}

/**
 * Yeni bir anıyı fotoğrafları, etiketleri ve kişileriyle birlikte kaydeder.
 * Hepsi tek bir transaction içinde: bir yerde hata olursa hiçbiri kaydedilmez.
 * Yeni anının id'sini döndürür.
 */
export async function createMemory(db: SQLiteDatabase, input: NewMemoryInput) {
  const id = randomUUID();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO memories
        (id, title, note, happened_at, latitude, longitude, place_name, location_source, emotion,
         created_at, updated_at, sync_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      id,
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

    for (const name of uniqueNames(input.tags)) {
      const tagId = await findOrCreateByName(db, 'tags', name);
      await db.runAsync('INSERT OR IGNORE INTO memory_tags (memory_id, tag_id) VALUES (?, ?)', id, tagId);
    }

    for (const name of uniqueNames(input.people)) {
      const personId = await findOrCreateByName(db, 'people', name);
      await db.runAsync(
        'INSERT OR IGNORE INTO memory_people (memory_id, person_id) VALUES (?, ?)',
        id,
        personId,
      );
    }
  });

  return id;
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
  const existing = await db.getFirstAsync<{ id: string }>(`SELECT id FROM ${table} WHERE name = ?`, name);
  if (existing) return existing.id;

  const id = randomUUID();
  await db.runAsync(`INSERT INTO ${table} (id, name) VALUES (?, ?)`, id, name);
  return id;
}
