import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { MemoryRow } from '@/components/MemoryRow';
import { listMemoriesWithCover, type MemoryListItem } from '@/db/memories';
import { colors, fontSize, spacing } from '@/theme';

// 📅 Zaman sekmesi: anılar tarih sırasıyla, en yeni en üstte.
// Bu basit liste; aylara göre gruplama ve detaya gitme Gün 5'te gelecek.
export default function TimelineScreen() {
  const db = useSQLiteContext();
  const [memories, setMemories] = useState<MemoryListItem[] | null>(null);

  // Sekmeye her gelindiğinde listeyi yeniden oku (yeni anı eklenmiş olabilir)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      listMemoriesWithCover(db)
        .then((rows) => {
          if (active) setMemories(rows);
        })
        .catch((error) => console.error('[zaman listesi]', error));
      return () => {
        active = false;
      };
    }, [db]),
  );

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
      <FlatList
        data={memories ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <MemoryRow memory={item} />}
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
  separator: {
    height: spacing.sm,
  },
});
