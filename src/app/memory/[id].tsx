import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDateTime } from '@/components/form/DateField';
import { LockedView } from '@/components/LockedView';
import MapView, { Marker } from '@/components/map/maps';
import { isLocked } from '@/db/locked';
import { deleteMemory, getMemory, setMemoryLocked, type MemoryDetail } from '@/db/memories';
import { EMOTIONS } from '@/db/types';
import { useOwnerId } from '@/services/auth';
import { canLock, lockMemories, useUnlocked } from '@/services/memoryLock';
import { deletePersistedPhoto, photoFileUri } from '@/services/photos';
import { colors, fontSize, radius, spacing } from '@/theme';

// 📖 Anı detay ekranı: kaydırmalı fotoğraf galerisi, başlık, duygu, tarih, yer, not, etiketler,
// kişiler ve küçük bir harita. Adres: /memory/<id>  (ör. Zaman listesinden ya da haritadaki karttan)
export default function MemoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [memory, setMemory] = useState<MemoryDetail | null | undefined>(undefined); // undefined = yükleniyor
  const [page, setPage] = useState(0);
  const unlocked = useUnlocked();

  // Ekrana her gelindiğinde yeniden oku (Bölüm 16'da düzenleyip dönünce güncel görünsün)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getMemory(db, ownerId, id)
        .then((row) => {
          if (active) setMemory(row);
        })
        .catch((error) => {
          console.error('[detay]', error);
          if (active) setMemory(null);
        });
      return () => {
        active = false;
      };
    }, [db, ownerId, id]),
  );

  const backButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Geri"
      onPress={() => router.back()}
      hitSlop={8}
      style={[styles.roundButton, { top: insets.top + spacing.sm, left: spacing.md }]}>
      <Ionicons name="chevron-back" size={22} color={colors.text} />
    </Pressable>
  );

  function handleDelete() {
    Alert.alert(
      'Anı silinsin mi?',
      'Bu anı ve fotoğrafları telefondan silinecek. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              const paths = await deleteMemory(db, id);
              paths.forEach(deletePersistedPhoto);
              console.log(`[silindi] ${id} · ${paths.length} fotoğraf`);
              router.back();
            } catch (error) {
              console.error('[silinemedi]', error);
              Alert.alert('Anı silinemedi', error instanceof Error ? error.message : String(error));
            }
          },
        },
      ],
    );
  }

  async function toggleLock(current: MemoryDetail) {
    try {
      if (isLocked(current)) {
        await setMemoryLocked(db, id, false);
        setMemory({ ...current, is_locked: 0 });
        return;
      }
      if (!(await canLock())) {
        Alert.alert(
          'Önce telefonuna kilit koy',
          'Anıyı kilitlemek için telefonunda bir şifre, parmak izi ya da yüz tanıma kurulu olmalı.',
        );
        return;
      }
      await setMemoryLocked(db, id, true);
      lockMemories();
      router.back();
    } catch (error) {
      console.error('[kilit]', error);
      Alert.alert('Kilit değiştirilemedi', error instanceof Error ? error.message : String(error));
    }
  }

  if (memory === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (memory === null) {
    return (
      <View style={styles.center}>
        {backButton}
        <Ionicons name="help-circle-outline" size={40} color={colors.textMuted} />
        <Text style={styles.muted}>Bu anı bulunamadı. Silinmiş olabilir.</Text>
      </View>
    );
  }

  if (isLocked(memory) && !unlocked) return <LockedView onClose={() => router.back()} />;

  const emotion = memory.emotion ? EMOTIONS[memory.emotion] : null;
  const hasLocation = memory.latitude !== null && memory.longitude !== null;
  const galleryHeight = Math.round(width * 1.05);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        {/* Galeri: yana kaydırınca sıradaki fotoğraf */}
        <View>
          <FlatList
            data={memory.photos}
            keyExtractor={(p) => p.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) =>
              setPage(Math.round(e.nativeEvent.contentOffset.x / width))
            }
            renderItem={({ item }) => (
              <Image
                source={{ uri: photoFileUri(item.local_uri) }}
                style={{ width, height: galleryHeight }}
                contentFit="cover"
                transition={150}
              />
            )}
          />
          {memory.photos.length > 1 && (
            <View style={styles.dots}>
              {memory.photos.map((p, i) => (
                <View key={p.id} style={[styles.dot, i === page && styles.dotActive]} />
              ))}
            </View>
          )}
          {memory.photos.length > 1 && (
            <View style={styles.counter}>
              <Text style={styles.counterText}>
                {page + 1}/{memory.photos.length}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.body}>
          <Text style={styles.title}>{memory.title}</Text>

          <View style={styles.metaList}>
            {emotion && <Meta icon="happy-outline" text={`${emotion.emoji} ${emotion.label}`} />}
            <Meta icon="calendar-outline" text={formatDateTime(new Date(memory.happened_at))} />
            {hasLocation && (
              <Meta
                icon="location-outline"
                text={memory.place_name ?? `${memory.latitude?.toFixed(4)}, ${memory.longitude?.toFixed(4)}`}
              />
            )}
          </View>

          {memory.note ? <Text style={styles.note}>{memory.note}</Text> : null}

          {memory.people.length > 0 && <Chips label="Kimlerle" icon="people-outline" items={memory.people} />}
          {memory.tags.length > 0 && <Chips label="Etiketler" icon="pricetag-outline" items={memory.tags} />}

          {hasLocation && (
            <View style={styles.mapBox}>
              <MapView
                style={StyleSheet.absoluteFill}
                liteMode // Android: hareketsiz, hafif harita resmi
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
                initialRegion={{
                  latitude: memory.latitude!,
                  longitude: memory.longitude!,
                  latitudeDelta: 0.02,
                  longitudeDelta: 0.02,
                }}>
                <Marker
                  coordinate={{ latitude: memory.latitude!, longitude: memory.longitude! }}
                  pinColor={colors.primary}
                />
              </MapView>
            </View>
          )}
        </View>
      </ScrollView>

      {backButton}
      <View style={[styles.actions, { top: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Paylaş"
          onPress={() => router.push({ pathname: '/memory/share/[id]', params: { id } })}
          hitSlop={8}
          style={styles.actionButton}>
          <Ionicons name="share-outline" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLocked(memory) ? 'Kilidi kaldır' : 'Kilitle'}
          onPress={() => toggleLock(memory)}
          hitSlop={8}
          style={styles.actionButton}>
          <Ionicons
            name={isLocked(memory) ? 'lock-closed' : 'lock-open-outline'}
            size={20}
            color={isLocked(memory) ? colors.primary : colors.text}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Düzenle"
          onPress={() => router.push({ pathname: '/memory/edit/[id]', params: { id } })}
          hitSlop={8}
          style={styles.actionButton}>
          <Ionicons name="create-outline" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sil"
          onPress={handleDelete}
          hitSlop={8}
          style={styles.actionButton}>
          <Ionicons name="trash-outline" size={20} color="#C0392B" />
        </Pressable>
      </View>
    </View>
  );
}

function Meta({ icon, text }: { icon: 'happy-outline' | 'calendar-outline' | 'location-outline'; text: string }) {
  return (
    <View style={styles.metaRow}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

function Chips({
  label,
  icon,
  items,
}: {
  label: string;
  icon: 'people-outline' | 'pricetag-outline';
  items: string[];
}) {
  return (
    <View style={styles.chipSection}>
      <View style={styles.metaRow}>
        <Ionicons name={icon} size={16} color={colors.textMuted} />
        <Text style={styles.chipLabel}>{label}</Text>
      </View>
      <View style={styles.chips}>
        {items.map((item) => (
          <View key={item} style={styles.chip}>
            <Text style={styles.chipText}>{item}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  muted: {
    fontSize: fontSize.body,
    color: colors.textMuted,
  },
  roundButton: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  actions: {
    position: 'absolute',
    right: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  dots: {
    position: 'absolute',
    bottom: spacing.md,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  dotActive: {
    backgroundColor: colors.surface,
  },
  counter: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  counterText: {
    fontSize: fontSize.caption,
    color: colors.surface,
    fontWeight: '600',
  },
  body: {
    padding: spacing.md,
    gap: spacing.md,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: '700',
    color: colors.text,
  },
  metaList: {
    gap: spacing.xs + 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    flex: 1,
    fontSize: fontSize.body,
    color: colors.text,
  },
  note: {
    fontSize: fontSize.body,
    lineHeight: 24,
    color: colors.text,
  },
  chipSection: {
    gap: spacing.sm,
  },
  chipLabel: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    fontSize: fontSize.caption,
    color: colors.text,
  },
  mapBox: {
    height: 160,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
});
