import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyLocalEdit } from './changes';
import { withDbLock } from './lock';
import type { MemoryListItem } from './memories';

// Seyahat albümü: aynı albüm adını taşıyan anılar. Bir anı en fazla bir albümde olabilir.
// Albüm bilgisi anının kendi satırında durur, böylece anıyla birlikte yedeklenir.

export type Album<T extends MemoryListItem = MemoryListItem> = {
  name: string;
  /** Eskiden yeniye: rota bu sırayla çizilir */
  memories: T[];
};

export class AlbumNameTakenError extends Error {}

const sameName = (a: string, b: string) =>
  a.toLocaleLowerCase('tr') === b.toLocaleLowerCase('tr');

/** Anıları albümlere ayırır; en yeni gezi en üstte. */
export function groupAlbums<T extends MemoryListItem>(memories: T[]): Album<T>[] {
  const albums = new Map<string, T[]>();
  for (const memory of memories) {
    if (!memory.album) continue;
    const list = albums.get(memory.album);
    if (list) list.push(memory);
    else albums.set(memory.album, [memory]);
  }
  return [...albums]
    .map(([name, list]) => ({
      name,
      memories: list.sort((a, b) => a.happened_at.localeCompare(b.happened_at)),
    }))
    .sort((a, b) =>
      b.memories[b.memories.length - 1].happened_at.localeCompare(
        a.memories[a.memories.length - 1].happened_at,
      ),
    );
}

/** Albümü verilen ad ve anılarla kaydeder. `oldName` boşsa yeni albümdür. */
export async function saveAlbum(
  db: SQLiteDatabase,
  ownerId: string,
  oldName: string | null,
  newName: string,
  memoryIds: string[],
) {
  const chosen = new Set(memoryIds);
  await withDbLock(() =>
    db.withTransactionAsync(async () => {
      const rows = await db.getAllAsync<{ id: string; album: string | null }>(
        'SELECT id, album FROM memories WHERE user_id = ? AND deleted_at IS NULL',
        ownerId,
      );
      const taken = rows.some(
        (row) => row.album && row.album !== oldName && sameName(row.album, newName),
      );
      if (taken) throw new AlbumNameTakenError();

      const now = new Date().toISOString();
      for (const { id, album } of rows) {
        let next = album;
        if (chosen.has(id)) next = newName;
        else if (oldName !== null && album === oldName) next = null; // albümden çıkarıldı
        if (next === album) continue; // değişmeyen anı boşuna yeniden yüklenmesin
        await db.runAsync(
          "UPDATE memories SET album = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
          next,
          now,
          id,
        );
      }
    }),
  );
  notifyLocalEdit();
}

/** Albümü dağıtır; anılar silinmez. */
export async function deleteAlbum(db: SQLiteDatabase, ownerId: string, name: string) {
  await withDbLock(() =>
    db.runAsync(
      `UPDATE memories SET album = NULL, updated_at = ?, sync_status = 'pending'
       WHERE user_id = ? AND album = ? AND deleted_at IS NULL`,
      new Date().toISOString(),
      ownerId,
      name,
    ),
  );
  notifyLocalEdit();
}

type Point = { latitude: number; longitude: number };

/** Noktalar arasındaki toplam kuş uçuşu mesafe, km. */
export function routeLength(points: Point[]) {
  const rad = (degree: number) => (degree * Math.PI) / 180;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const h =
      Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
      Math.cos(rad(a.latitude)) *
        Math.cos(rad(b.latitude)) *
        Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
    total += 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  return total;
}

/** "17 – 21 Eylül 2026" gibi; tek günse tek tarih. */
export function dateRange(memories: { happened_at: string }[]) {
  const full = { day: 'numeric', month: 'long', year: 'numeric' } as const;
  const first = new Date(memories[0].happened_at);
  const last = new Date(memories[memories.length - 1].happened_at);
  const end = last.toLocaleDateString('tr-TR', full);
  if (first.toDateString() === last.toDateString()) return end;
  const sameYear = first.getFullYear() === last.getFullYear();
  const sameMonth = sameYear && first.getMonth() === last.getMonth();
  const start = sameMonth
    ? String(first.getDate())
    : first.toLocaleDateString('tr-TR', sameYear ? { day: 'numeric', month: 'long' } : full);
  return `${start} – ${end}`;
}
