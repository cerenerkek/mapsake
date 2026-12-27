import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MemoryRow } from '@/components/MemoryRow';
import { RouteMap, type Stop } from '@/components/map/RouteMap';
import { ScreenHeader } from '@/components/ScreenHeader';
import { dateRange, deleteAlbum, groupAlbums, routeLength } from '@/db/albums';
import { useOwnerId } from '@/services/auth';
import { useMemories } from '@/services/useMemories';
import { colors, fontSize, radius, spacing } from '@/theme';

const openMemory = (id: string) => router.push({ pathname: '/memory/[id]', params: { id } });

// 🧳 Tek bir albüm: üstte rota haritası, altında aynı numaralarla anılar (eskiden yeniye).
export default function AlbumScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const memories = useMemories();
  const items = groupAlbums(memories ?? []).find((album) => album.name === name)?.memories ?? [];

  const stops = items.flatMap((m, index): Stop[] =>
    m.latitude !== null && m.longitude !== null
      ? [{ id: m.id, number: index + 1, latitude: m.latitude, longitude: m.longitude }]
      : [],
  );
  const km = Math.round(routeLength(stops));
  const missing = items.length - stops.length;

  function handleDelete() {
    Alert.alert('Albüm silinsin mi?', 'Yalnızca albüm kalkar; içindeki anılar silinmez.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Albümü sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAlbum(db, ownerId, name);
            router.back();
          } catch (error) {
            console.error('[albüm]', error);
            Alert.alert('Albüm silinemedi', 'Tekrar dener misin?');
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title={name}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Albümü düzenle"
          hitSlop={8}
          onPress={() => router.push({ pathname: '/album/edit', params: { name } })}>
          <Ionicons name="create-outline" size={22} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Albümü sil"
          hitSlop={8}
          onPress={handleDelete}>
          <Ionicons name="trash-outline" size={22} color="#C0392B" />
        </Pressable>
      </ScreenHeader>

      {stops.length > 0 && (
        <View style={styles.map}>
          {/* Duraklar değişince harita yeni rotaya göre baştan açılsın */}
          <RouteMap
            key={stops.map((s) => `${s.id}@${s.latitude},${s.longitude}`).join('|')}
            stops={stops}
            onPress={openMemory}
          />
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          items.length > 0 ? (
            <Text style={styles.summary}>
              {dateRange(items)} · {items.length} anı
              {km > 0 ? ` · kuş uçuşu ${km.toLocaleString('tr-TR')} km` : ''}
              {missing > 0 ? `\n${missing} anının konumu yok, rotada görünmüyor.` : ''}
            </Text>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <View style={styles.row}>
            <Text style={styles.number}>{index + 1}</Text>
            <View style={styles.memory}>
              <MemoryRow memory={item} onPress={() => openMemory(item.id)} />
            </View>
          </View>
        )}
        ListEmptyComponent={
          memories ? <Text style={styles.summary}>Bu albümde anı kalmadı.</Text> : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  map: {
    height: '40%',
    marginHorizontal: spacing.md,
    overflow: 'hidden',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  list: { padding: spacing.md, gap: spacing.sm },
  summary: { fontSize: fontSize.caption, lineHeight: 20, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  number: {
    width: 22,
    textAlign: 'center',
    fontSize: fontSize.caption,
    fontWeight: '700',
    color: colors.primary,
  },
  memory: { flex: 1 },
});
