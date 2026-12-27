import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isLocked, type Masked } from '@/db/locked';
import type { MemoryListItem } from '@/db/memories';
import { EMOTIONS, type SyncStatus } from '@/db/types';
import { photoFileUri } from '@/services/photos';
import { colors, fontSize, radius, spacing } from '@/theme';

/** "20 Eylül 2026" */
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Buluta yükleme durumu simgesi: ⏳ bekliyor, ☁️✓ yüklendi, ⚠ hata
const SYNC_ICON: Record<SyncStatus, { name: 'time-outline' | 'cloud-done-outline' | 'alert-circle-outline'; color: string; label: string }> = {
  pending: { name: 'time-outline', color: colors.textMuted, label: 'Buluta yüklenmeyi bekliyor' },
  synced: { name: 'cloud-done-outline', color: '#3A8F5C', label: 'Buluta yüklendi' },
  error: { name: 'alert-circle-outline', color: '#C0392B', label: 'Buluta yüklenemedi' },
};

// Zaman listesindeki tek bir anı satırı: kapak fotoğrafı, başlık, tarih, fotoğraf sayısı, yükleme durumu.
export function MemoryRow({
  memory,
  onPress,
}: {
  memory: MemoryListItem & Masked;
  onPress?: () => void;
}) {
  const sync = SYNC_ICON[memory.sync_status];
  const emoji = memory.emotion ? EMOTIONS[memory.emotion]?.emoji : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {memory.cover_path ? (
        <Image
          source={{ uri: photoFileUri(memory.cover_path) }}
          style={styles.cover}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <View style={[styles.cover, styles.coverEmpty]}>
          <Ionicons
            name={memory.masked ? 'lock-closed' : 'image-outline'}
            size={24}
            color={memory.masked ? colors.primary : colors.textMuted}
          />
        </View>
      )}

      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={1}>
          {emoji ? `${emoji} ` : ''}
          {memory.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {formatDate(memory.happened_at)}
          {memory.masked ? '' : ` · ${memory.photo_count} fotoğraf`}
        </Text>
        {memory.place_name ? (
          <Text style={styles.meta} numberOfLines={1}>
            📍 {memory.place_name}
          </Text>
        ) : null}
      </View>

      {isLocked(memory) && !memory.masked && (
        <Ionicons
          name="lock-open-outline"
          size={16}
          color={colors.textMuted}
          accessibilityLabel="Kilitli anı, şu an açık"
        />
      )}
      <Ionicons
        name={sync.name}
        size={18}
        color={sync.color}
        accessibilityLabel={sync.label}
      />
    </Pressable>
  );
}

const COVER_SIZE = 64;

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.7,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cover: {
    width: COVER_SIZE,
    height: COVER_SIZE,
    borderRadius: radius.sm,
    backgroundColor: colors.border,
  },
  coverEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.text,
  },
  meta: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
});
