import type { SQLiteDatabase } from 'expo-sqlite';

import { listMemoriesWithCover, type MemoryListItem } from './memories';
import type { Emotion } from './types';

// Arama ve filtre. SQLite büyük/küçük harfte Türkçe harfleri tanımaz ("Ç" ile "ç" farklı sayılır);
// bu yüzden anılar bir kez okunur, eşleştirme burada yapılır. İnternet gerekmez.

export type SearchableMemory = MemoryListItem & {
  tags: string[];
  people: string[];
  /** Aranacak bütün yazılar tek satırda, sadeleştirilmiş hâlde */
  text: string;
};

export type Filters = {
  query: string;
  tags: string[];
  people: string[];
  emotion: Emotion | null;
};

/** Harf farklarını yok sayar: "Çeşme", "ÇEŞME" ve "cesme" aynı olur. */
export function simplify(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}

export async function listSearchable(
  db: SQLiteDatabase,
  ownerId: string,
): Promise<SearchableMemory[]> {
  const [memories, details, tagRows, peopleRows] = await Promise.all([
    listMemoriesWithCover(db, ownerId),
    db.getAllAsync<{ id: string; note: string | null; place_name: string | null }>(
      'SELECT id, note, place_name FROM memories WHERE user_id = ? AND deleted_at IS NULL',
      ownerId,
    ),
    db.getAllAsync<NameRow>(
      `SELECT mt.memory_id, t.name FROM memory_tags mt
       JOIN tags t ON t.id = mt.tag_id JOIN memories m ON m.id = mt.memory_id
       WHERE m.user_id = ? AND m.deleted_at IS NULL`,
      ownerId,
    ),
    db.getAllAsync<NameRow>(
      `SELECT mp.memory_id, p.name FROM memory_people mp
       JOIN people p ON p.id = mp.person_id JOIN memories m ON m.id = mp.memory_id
       WHERE m.user_id = ? AND m.deleted_at IS NULL`,
      ownerId,
    ),
  ]);
  const detailOf = new Map(details.map((d) => [d.id, d]));
  const tagsOf = groupNames(tagRows);
  const peopleOf = groupNames(peopleRows);

  return memories.map((memory) => {
    const detail = detailOf.get(memory.id);
    const tags = tagsOf.get(memory.id) ?? [];
    const people = peopleOf.get(memory.id) ?? [];
    // "17 Eylül 2026": ay adı ya da yılla da aranabilsin
    const date = new Date(memory.happened_at).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const parts = [memory.title, memory.album, detail?.note, detail?.place_name, date, ...tags, ...people];
    return { ...memory, tags, people, text: simplify(parts.filter(Boolean).join('\n')) };
  });
}

/** Seçilenlerin HEPSİNE uyan anılar: iki kişi seçiliyse ikisinin de olduğu anılar gelir. */
export function filterMemories(memories: SearchableMemory[], filters: Filters) {
  const words = simplify(filters.query).split(/\s+/).filter(Boolean);
  return memories.filter(
    (m) =>
      words.every((word) => m.text.includes(word)) &&
      filters.tags.every((tag) => m.tags.includes(tag)) &&
      filters.people.every((person) => m.people.includes(person)) &&
      (filters.emotion === null || m.emotion === filters.emotion),
  );
}

/** Kullanılan adlar, en çok kullanılan önce. Filtre düğmeleri için. */
export function namesByUse(memories: SearchableMemory[], kind: 'tags' | 'people') {
  const counts = new Map<string, number>();
  for (const memory of memories) {
    for (const name of memory[kind]) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'tr'))
    .map(([name]) => name);
}

type NameRow = { memory_id: string; name: string };

function groupNames(rows: NameRow[]) {
  const groups = new Map<string, string[]>();
  for (const { memory_id, name } of rows) {
    const names = groups.get(memory_id);
    if (names) names.push(name);
    else groups.set(memory_id, [name]);
  }
  return groups;
}
