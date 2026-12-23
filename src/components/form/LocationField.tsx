import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { MemoryLocation } from '@/services/location';
import { colors, fontSize, radius, spacing } from '@/theme';

export type LocationStatus = 'idle' | 'loading' | 'found' | 'denied' | 'none';

type Props = {
  status: LocationStatus;
  location: MemoryLocation | null;
  /** Dokununca haritadan seçme ekranı açılır (Bölüm 12). */
  onPress?: () => void;
};

const MESSAGES: Record<Exclude<LocationStatus, 'found'>, string> = {
  idle: 'Fotoğraf ekleyince konum otomatik bulunur',
  loading: 'Konum bulunuyor…',
  denied: 'Konum izni yok · haritadan seçebilirsin',
  none: 'Konum bulunamadı · haritadan seçebilirsin',
};

/** Formdaki konum satırı: bulunan yer adı ve koordinat, ya da durumu anlatan bir mesaj. */
export function LocationField({ status, location, onPress }: Props) {
  const found = status === 'found' && location;
  const coordsText = location
    ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
    : '';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={!onPress || status === 'loading'}
      style={({ pressed }) => [styles.box, !found && styles.boxEmpty, pressed && styles.pressed]}>
      {status === 'loading' ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Ionicons
          name={found ? 'location' : 'location-outline'}
          size={20}
          color={found ? colors.primary : colors.textMuted}
        />
      )}
      <View style={styles.texts}>
        {found ? (
          <>
            <Text style={styles.place} numberOfLines={1}>
              {location.placeName ?? 'Adı bilinmeyen yer'}
            </Text>
            <Text style={styles.coords}>{coordsText}</Text>
          </>
        ) : (
          <Text style={styles.message}>{MESSAGES[status as Exclude<LocationStatus, 'found'>]}</Text>
        )}
      </View>
      {onPress && status !== 'loading' && (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      )}
    </Pressable>
  );
}

/** Konumun nereden geldiğini anlatan kısa ipucu (FormField'ın hint'i için). */
export function locationHint(location: MemoryLocation | null) {
  if (!location) return undefined;
  return { exif: '(fotoğraftan)', device: '(şu anki konumun)', manual: '(elle seçildi)' }[
    location.source
  ];
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  boxEmpty: {
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.7,
  },
  texts: {
    flex: 1,
  },
  place: {
    fontSize: fontSize.body,
    fontWeight: '600',
    color: colors.text,
  },
  coords: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
  message: {
    fontSize: fontSize.body,
    color: colors.textMuted,
  },
});
