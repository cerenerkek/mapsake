import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { FilterRow } from '@/components/FilterRow';
import { MemoryRow } from '@/components/MemoryRow';
import { onMemoriesChanged } from '@/db/changes';
import { filterMemories, listSearchable, namesByUse, type SearchableMemory } from '@/db/search';
import { EMOTIONS, type Emotion } from '@/db/types';
import { useOwnerId } from '@/services/auth';
import { useMasked } from '@/services/memoryLock';
import { colors, fontSize, radius, spacing } from '@/theme';

const toggle = (list: string[], name: string) =>
  list.includes(name) ? list.filter((item) => item !== name) : [...list, name];

// 🔍 Ara sekmesi: kelimeyle arama + duygu, kişi ve etiket filtreleri. Hepsi birlikte çalışır.
export default function SearchScreen() {
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const [rows, setRows] = useState<SearchableMemory[] | null>(null);
  const memories = useMasked(rows);
  const [query, setQuery] = useState('');
  const [pickedTags, setPickedTags] = useState<string[]>([]);
  const [pickedPeople, setPickedPeople] = useState<string[]>([]);
  const [pickedEmotion, setPickedEmotion] = useState<Emotion | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const read = () =>
        listSearchable(db, ownerId)
          .then((list) => {
            if (active) setRows(list);
          })
          .catch((error) => console.error('[arama]', error));
      read();
      const stopListening = onMemoriesChanged(read);
      return () => {
        active = false;
        stopListening();
      };
    }, [db, ownerId]),
  );

  const all = useMemo(() => memories ?? [], [memories]);
  const tagNames = useMemo(() => namesByUse(all, 'tags'), [all]);
  const peopleNames = useMemo(() => namesByUse(all, 'people'), [all]);
  const emotions = (Object.keys(EMOTIONS) as Emotion[]).filter((key) =>
    all.some((m) => m.emotion === key),
  );

  // Seçiliyken son anısı silinen bir filtre ekranda görünmeden sonuçları gizlemesin
  const tags = pickedTags.filter((name) => tagNames.includes(name));
  const people = pickedPeople.filter((name) => peopleNames.includes(name));
  const emotion = pickedEmotion && emotions.includes(pickedEmotion) ? pickedEmotion : null;

  const results = filterMemories(all, { query, tags, people, emotion });
  const filtering = query.trim() !== '' || tags.length + people.length > 0 || emotion !== null;

  function clear() {
    setQuery('');
    setPickedTags([]);
    setPickedPeople([]);
    setPickedEmotion(null);
  }

  if (memories !== null && memories.length === 0) {
    return (
      <EmptyState
        icon="search-outline"
        title="Anılarında ara"
        description="Anı ekledikçe kelimeyle, etiketle, kişiyle ya da duyguyla bulabileceksin."
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Başlık, not, yer, kişi, ay…"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Anılarda ara"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          style={styles.input}
        />
        {query !== '' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Yazıyı temizle"
            hitSlop={12}
            onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.filters}>
        <FilterRow
          title="Duygu"
          options={emotions.map((key) => ({
            key,
            label: `${EMOTIONS[key].emoji} ${EMOTIONS[key].label}`,
          }))}
          selected={emotion ? [emotion] : []}
          onToggle={(key) => setPickedEmotion(key === emotion ? null : (key as Emotion))}
        />
        <FilterRow
          title="Kişi"
          options={peopleNames.map((name) => ({ key: name, label: name }))}
          selected={people}
          onToggle={(name) => setPickedPeople(toggle(people, name))}
        />
        <FilterRow
          title="Etiket"
          options={tagNames.map((name) => ({ key: name, label: `#${name}` }))}
          selected={tags}
          onToggle={(name) => setPickedTags(toggle(tags, name))}
        />
      </View>

      <View style={styles.summary}>
        <Text style={styles.count}>{memories ? `${results.length} anı` : ''}</Text>
        {filtering && (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={clear}>
            <Text style={styles.clear}>Temizle</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <MemoryRow
            memory={item}
            onPress={() => router.push({ pathname: '/memory/[id]', params: { id: item.id } })}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          memories ? <Text style={styles.empty}>Bu aramaya uyan anı yok.</Text> : undefined
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    margin: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, paddingVertical: 12, fontSize: fontSize.body, color: colors.text },
  filters: { gap: spacing.sm },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  count: { fontSize: fontSize.caption, color: colors.textMuted },
  clear: { fontSize: fontSize.caption, fontWeight: '600', color: colors.primary },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  separator: { height: spacing.sm },
  empty: {
    paddingTop: spacing.xl,
    textAlign: 'center',
    fontSize: fontSize.body,
    color: colors.textMuted,
  },
});
