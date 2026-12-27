import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { Masked } from '@/db/locked';
import type { MemoryListItem } from '@/db/memories';
import { EMOTIONS } from '@/db/types';
import { photoFileUri } from '@/services/photos';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props = {
  memories: (MemoryListItem & Masked)[];
  onClose: () => void;
  /** Karta dokununca anının detayı açılır. */
  onOpen?: (memory: MemoryListItem) => void;
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Haritanın altında açılan önizleme. Tek anı için tek kart; aynı noktadaki birden çok anı için
// yana kaydırılabilen kartlar.
export function MemoryPreview({ memories, onClose, onOpen }: Props) {
  const { width } = useWindowDimensions();
  const many = memories.length > 1;
  const cardWidth = many ? width - spacing.md * 2 - 40 : width - spacing.md * 2;

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + spacing.sm}
        decelerationRate="fast"
        contentContainerStyle={styles.scroll}>
        {memories.map((m) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            onPress={onOpen ? () => onOpen(m) : undefined}
            style={({ pressed }) => [styles.card, { width: cardWidth }, pressed && onOpen && styles.pressed]}>
            {m.cover_path ? (
              <Image source={{ uri: photoFileUri(m.cover_path) }} style={styles.cover} contentFit="cover" />
            ) : (
              <View style={[styles.cover, styles.coverEmpty, styles.coverLocked]}>
                <Ionicons name="lock-closed" size={22} color={colors.primary} />
              </View>
            )}
            <View style={styles.texts}>
              <Text style={styles.title} numberOfLines={1}>
                {m.emotion ? `${EMOTIONS[m.emotion]?.emoji ?? ''} ` : ''}
                {m.title}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {formatDate(m.happened_at)}
                {m.masked ? '' : ` · ${m.photo_count} fotoğraf`}
              </Text>
              {m.place_name ? (
                <Text style={styles.meta} numberOfLines={1}>
                  📍 {m.place_name}
                </Text>
              ) : null}
            </View>
            {onOpen && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
          </Pressable>
        ))}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Önizlemeyi kapat"
        onPress={onClose}
        hitSlop={10}
        style={styles.close}>
        <Ionicons name="close" size={16} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.md,
  },
  scroll: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  pressed: {
    opacity: 0.85,
  },
  cover: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
  },
  coverLocked: { alignItems: 'center', justifyContent: 'center' },
  coverEmpty: {
    backgroundColor: colors.primarySoft,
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
  close: {
    position: 'absolute',
    top: -12,
    right: spacing.md - 6,
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
