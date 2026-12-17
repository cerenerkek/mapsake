import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { PickedPhoto } from '@/services/photos';
import { colors, radius, spacing } from '@/theme';

type Props = {
  photos: PickedPhoto[];
  canAddMore: boolean;
  onRemove: (index: number) => void;
  onAddMore: () => void;
};

const THUMB_SIZE = 96;

// Seçilen fotoğrafların yatay kaydırılan önizleme şeridi.
// İlk fotoğraf "Kapak" olur; her küçük resimde çıkarmak için ✕, en sonda daha fazla eklemek için + var.
export function PhotoStrip({ photos, canAddMore, onRemove, onAddMore }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {photos.map((photo, index) => (
        <View key={photo.uri} style={styles.thumbWrapper}>
          <Image source={{ uri: photo.uri }} style={styles.thumb} contentFit="cover" transition={150} />
          {index === 0 && (
            <View style={styles.coverBadge}>
              <Text style={styles.coverText}>Kapak</Text>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${index + 1}. fotoğrafı çıkar`}
            onPress={() => onRemove(index)}
            hitSlop={8}
            style={styles.removeButton}>
            <Ionicons name="close" size={14} color="#FFFFFF" />
          </Pressable>
        </View>
      ))}

      {canAddMore && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Daha fazla fotoğraf ekle"
          onPress={onAddMore}
          style={({ pressed }) => [styles.addTile, pressed && styles.pressed]}>
          <Ionicons name="add" size={32} color={colors.primary} />
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm, // ✕ butonu taşabilsin diye
  },
  thumbWrapper: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radius.sm,
    backgroundColor: colors.border,
  },
  coverBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  coverText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  addTile: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  pressed: {
    opacity: 0.7,
  },
});
