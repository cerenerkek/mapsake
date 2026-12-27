import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { photoFileUri } from '@/services/photos';
import { colors } from '@/theme';

type Props = {
  id: string;
  latitude: number;
  longitude: number;
  coverPath: string | null;
  /** Kümeyse içindeki anı sayısı: sağ üstte rozet olarak görünür. */
  count?: number;
  onPress?: () => void;
};

const SIZE = 52;

// Haritadaki tek bir anı: kapak fotoğrafı yuvarlak bir çerçevede, altında küçük bir sivri uç.
//
// Neden tracksViewChanges? Harita, özel pinleri bir kez "fotoğrafını çekip" resim olarak çizer.
// Fotoğraf daha yüklenmeden çekerse pin boş görünür. Bu yüzden fotoğraf yüklenene kadar
// değişiklikleri izlemesini (true), yüklendikten sonra bırakmasını (false) söylüyoruz;
// hep true kalırsa çok pinli haritada telefon yorulur.
export function PhotoMarker({ id, latitude, longitude, coverPath, count, onPress }: Props) {
  const [loaded, setLoaded] = useState(false);

  // Kapaksız (kilitli) pinde beklenecek fotoğraf yok; simge çizilsin diye kısa bir süre tanı
  useEffect(() => {
    if (coverPath) return;
    const timer = setTimeout(() => setLoaded(true), 500);
    return () => clearTimeout(timer);
  }, [coverPath]);

  return (
    <Marker
      identifier={id}
      coordinate={{ latitude, longitude }}
      anchor={{ x: 0.5, y: 1 }} // pinin ucu tam konuma denk gelsin
      tracksViewChanges={!loaded}
      onPress={onPress}>
      <View style={styles.wrap}>
        <View style={styles.frame}>
          {coverPath ? (
            <Image
              source={{ uri: photoFileUri(coverPath) }}
              style={styles.photo}
              onLoad={() => setLoaded(true)}
              onError={() => setLoaded(true)}
            />
          ) : (
            <View style={[styles.photo, styles.empty]}>
              <Ionicons name="lock-closed" size={20} color={colors.primary} />
            </View>
          )}
        </View>
        <View style={styles.tail} />
        {count ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
          </View>
        ) : null}
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingTop: 6, // rozet çerçevenin dışına taşıyor; kesilmesin
    paddingHorizontal: 8,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.surface,
  },
  frame: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  // CSS üçgen hilesi: kenarlıkları saydam bir kutunun yalnızca üst kenarı görünür → aşağı bakan üçgen
  tail: {
    width: 0,
    height: 0,
    marginTop: -1,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.surface,
  },
});
