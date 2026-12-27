import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { MemoryRow } from '@/components/MemoryRow';
import { onMemoriesChanged } from '@/db/changes';
import { listMemoriesWithCover, type MemoryListItem } from '@/db/memories';
import { useOwnerId } from '@/services/auth';
import { useMasked } from '@/services/memoryLock';
import { useSyncState } from '@/sync';
import { colors, fontSize, spacing } from '@/theme';

// 📅 Zaman sekmesi: anılar tarih sırasıyla, en yeni en üstte.
// Anılar aylara göre gruplanır ("Eylül 2026"); bir anıya dokununca detayı açılır.

type Section = { title: string; data: MemoryListItem[] };

/** Tarihe göre sıralı listeyi ay ay gruplar. Liste zaten en yeniden eskiye sıralı geliyor. */
function groupByMonth(memories: MemoryListItem[]): Section[] {
  const sections: Section[] = [];
  for (const memory of memories) {
    const title = new Date(memory.happened_at).toLocaleDateString('tr-TR', {
      month: 'long',
      year: 'numeric',
    });
    const last = sections.at(-1);
    if (last?.title === title) last.data.push(memory);
    else sections.push({ title, data: [memory] });
  }
  return sections;
}
export default function TimelineScreen() {
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const restoring = useSyncState().phase === 'downloading';
  const [rows, setRows] = useState<MemoryListItem[] | null>(null);
  const memories = useMasked(rows);

  // Sekmeye her gelindiğinde listeyi yeniden oku (yeni anı eklenmiş olabilir)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const read = () =>
        listMemoriesWithCover(db, ownerId)
          .then((list) => {
            if (active) setRows(list);
          })
          .catch((error) => console.error('[zaman listesi]', error));
      read();
      const stopListening = onMemoriesChanged(read);
      return () => {
        active = false;
        stopListening();
      };
    }, [db, ownerId]),
  );

  if (memories !== null && memories.length === 0 && restoring) {
    return (
      <EmptyState
        icon="cloud-download-outline"
        title="Anıların geri geliyor…"
        description="Buluttaki anıların bu telefona indiriliyor."
      />
    );
  }

  if (memories !== null && memories.length === 0) {
    return (
      <EmptyState
        icon="calendar-outline"
        title="Henüz anı yok"
        description="Eklediğin anılar burada tarih sırasıyla dizilecek."
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <SectionList
        sections={groupByMonth(memories ?? [])}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <MemoryRow memory={item} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: item.id } })} />
        )}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.sectionCount}>{section.data.length}</Text>
          </View>
        )}
        stickySectionHeadersEnabled
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Zaman</Text>
            {memories ? <Text style={styles.count}>{memories.length} anı</Text> : null}
          </View>
        }
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  list: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.display,
    fontWeight: '700',
    color: colors.text,
  },
  count: {
    fontSize: fontSize.body,
    color: colors.textMuted,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background, // yapışkan başlık altındaki satırları örtsün
  },
  sectionTitle: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.text,
    textTransform: 'capitalize',
  },
  sectionCount: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
  separator: {
    height: spacing.sm,
  },
});
