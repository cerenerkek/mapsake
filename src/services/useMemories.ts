import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { onMemoriesChanged } from '@/db/changes';
import { listMemoriesWithCover, type MemoryListItem } from '@/db/memories';

import { useOwnerId } from './auth';
import { useMasked } from './memoryLock';

/** Hesabın bütün anıları; ekrana her gelindiğinde ve bir şey değiştiğinde yenilenir. null = okunuyor. */
export function useMemories() {
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const [rows, setRows] = useState<MemoryListItem[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const read = () =>
        listMemoriesWithCover(db, ownerId)
          .then((list) => {
            if (active) setRows(list);
          })
          .catch((error) => console.error('[anılar]', error));
      read();
      const stopListening = onMemoriesChanged(read);
      return () => {
        active = false;
        stopListening();
      };
    }, [db, ownerId]),
  );

  return useMasked(rows);
}
