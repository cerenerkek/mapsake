import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/ScreenHeader';
import { dateRange, groupAlbums } from '@/db/albums';
import { photoFileUri } from '@/services/photos';
import { useMemories } from '@/services/useMemories';
import { colors, fontSize, radius, spacing } from '@/theme';

// 🧳 Seyahat albümleri listesi. Ben sekmesinden açılır.
export default function AlbumsScreen() {
  const memories = useMemories();
  const albums = groupAlbums(memories ?? []);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Seyahat albümleri">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Yeni albüm"
          hitSlop={12}
          onPress={() => router.push('/album/edit')}>
          <Ionicons name="add" size={28} color={colors.primary} />
        </Pressable>
      </ScreenHeader>

      <FlatList
        data={albums}
        keyExtractor={(album) => album.name}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const cover = item.memories.find((m) => m.cover_path)?.cover_path;
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/album/view', params: { name: item.name } })}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              {cover ? (
                <Image source={{ uri: photoFileUri(cover) }} style={styles.cover} contentFit="cover" />
              ) : (
                <View style={[styles.cover, styles.coverEmpty]}>
                  <Ionicons name="airplane-outline" size={32} color={colors.primary} />
                </View>
              )}
              <View style={styles.texts}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.meta}>
                  {dateRange(item.memories)} · {item.memories.length} anı
                </Text>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          memories ? (
            <View style={styles.empty}>
              <Ionicons name="airplane-outline" size={40} color={colors.primary} />
              <Text style={styles.emptyText}>
                Bir gezideki anılarını albümde topla; haritada rota çizgisiyle birleşsinler.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/album/edit')}
                style={styles.button}>
                <Text style={styles.buttonText}>İlk albümünü oluştur</Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, paddingTop: 0, gap: spacing.md },
  card: {
    overflow: 'hidden',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.6 },
  cover: { width: '100%', height: 140 },
  coverEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  texts: { gap: 4, padding: spacing.md },
  name: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  meta: { fontSize: fontSize.caption, color: colors.textMuted },
  empty: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  emptyText: { textAlign: 'center', fontSize: fontSize.body, lineHeight: 22, color: colors.textMuted },
  button: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  buttonText: { fontSize: fontSize.body, fontWeight: '700', color: colors.surface },
});
