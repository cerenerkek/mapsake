import type { SQLiteDatabase } from 'expo-sqlite';

// Veritabanı şemasının numaralı adımları (migration).
// KURAL: Telefona kurulmuş bir adım asla değiştirilmez. Değişiklik gerekirse listenin sonuna yeni adım eklenir.
// Dizideki 1. eleman şema v1, 2. eleman v2... olur.
const MIGRATIONS: string[] = [
  // v1: başlangıç tabloları
  `
  CREATE TABLE memories (
    id              TEXT PRIMARY KEY NOT NULL,
    title           TEXT NOT NULL,
    note            TEXT,
    happened_at     TEXT NOT NULL,
    latitude        REAL,
    longitude       REAL,
    place_name      TEXT,
    location_source TEXT CHECK (location_source IN ('exif', 'device', 'manual')),
    emotion         TEXT,
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL,
    deleted_at      TEXT,
    sync_status     TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'error'))
  );
  CREATE INDEX idx_memories_happened_at ON memories (happened_at);
  CREATE INDEX idx_memories_sync_status ON memories (sync_status);

  CREATE TABLE photos (
    id          TEXT PRIMARY KEY NOT NULL,
    memory_id   TEXT NOT NULL REFERENCES memories (id) ON DELETE CASCADE,
    local_uri   TEXT NOT NULL,
    remote_path TEXT,
    width       INTEGER,
    height      INTEGER,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    taken_at    TEXT,
    created_at  TEXT NOT NULL,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'error'))
  );
  CREATE INDEX idx_photos_memory_id ON photos (memory_id);

  CREATE TABLE tags (
    id   TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE
  );
  CREATE TABLE memory_tags (
    memory_id TEXT NOT NULL REFERENCES memories (id) ON DELETE CASCADE,
    tag_id    TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    PRIMARY KEY (memory_id, tag_id)
  );

  CREATE TABLE people (
    id   TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE
  );
  CREATE TABLE memory_people (
    memory_id TEXT NOT NULL REFERENCES memories (id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
    PRIMARY KEY (memory_id, person_id)
  );
  `,

  // v2: her anının bir sahibi var. Aynı telefonda farklı hesaplar birbirinin anılarını görmesin.
  // Bu sürümden önce eklenen anıların sahibi boş (NULL) kalır; giriş yapan kişiye sorularak bir hesaba eklenir.
  `
  ALTER TABLE memories ADD COLUMN user_id TEXT;
  CREATE INDEX idx_memories_user_id ON memories (user_id, happened_at);
  `,

  // v3: kilitli anılar (1 = kilitli)
  `
  ALTER TABLE memories ADD COLUMN is_locked INTEGER NOT NULL DEFAULT 0;
  `,

  // v4: seyahat albümü (anının içinde bulunduğu albümün adı)
  `
  ALTER TABLE memories ADD COLUMN album TEXT;
  `,
];

/** Koddaki en yeni şema sürümü. */
export const SCHEMA_VERSION = MIGRATIONS.length;

/**
 * Uygulama her açıldığında çalışır (SQLiteProvider'ın onInit'i).
 * Telefondaki veritabanının sürümüne bakar ve yalnızca eksik adımları sırayla uygular.
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  // WAL: okuma ve yazma birbirini daha az bekler.
  // foreign_keys: SQLite'ta ilişki kuralları (ON DELETE CASCADE gibi) varsayılan olarak kapalıdır, açıyoruz.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  for (let version = currentVersion; version < SCHEMA_VERSION; version++) {
    // Her adım bir transaction içinde: ya tamamı uygulanır ya hiçbiri.
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

/** Telefondaki veritabanının şu anki şema sürümü. */
export async function getSchemaVersion(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}
