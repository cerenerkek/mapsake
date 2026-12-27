import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useRef, type ComponentRef, type Ref } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import MapView from '@/components/map/maps';
import type { MemoryDetail } from '@/db/memories';
import { photoFileUri } from '@/services/photos';
import { colors, fontSize, spacing } from '@/theme';

const SNAPSHOT_TIMEOUT = 10_000;
const PIN_SIZE = 40;

type Props = {
  ref: Ref<ComponentRef<typeof View>>;
  memory: MemoryDetail;
  photoPath: string;
  width: number;
  showMap: boolean;
  /** Haritanın çekilmiş resmi; null = henüz hazır değil */
  mapImage: string | null;
  onMapImage: (uri: string) => void;
  onMapFailed: () => void;
  onPhotoReady: () => void;
};

// Paylaşılacak görselin kendisi: üstte fotoğraf, altında harita, en altta başlık, tarih ve yer.
// Ekranda ne görünüyorsa görsele o girer. Canlı harita görsele güvenilir biçimde çizilemediği için
// önce haritanın resmi çekilir, sonra canlı haritanın yerine o resim konur.
export function ShareCard(props: Props) {
  const { ref, memory, photoPath, width, showMap, mapImage } = props;
  const date = new Date(memory.happened_at).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const mapHeight = Math.round(width * 0.42);

  return (
    // collapsable=false: Android bu kutuyu "gereksiz" sayıp kaldırmasın, görseli ondan üretiyoruz
    <View ref={ref} collapsable={false} style={[styles.card, { width }]}>
      <Image
        source={{ uri: photoFileUri(photoPath) }}
        style={{ width, height: Math.round(width * (showMap ? 0.85 : 1.15)) }}
        contentFit="cover"
        onLoad={props.onPhotoReady}
      />

      {showMap && (
        <View style={{ width, height: mapHeight }}>
          {mapImage ? (
            <Image source={{ uri: mapImage }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <MapSnapshot
              latitude={memory.latitude!}
              longitude={memory.longitude!}
              onDone={props.onMapImage}
              onFail={props.onMapFailed}
            />
          )}
          {/* Harita anının tam üstüne ortalı; pinin ucu ortaya gelsin */}
          <View style={styles.pin} pointerEvents="none">
            <Ionicons name="location" size={PIN_SIZE} color={colors.primary} />
          </View>
          {Platform.OS === 'android' && (
            <Text style={styles.credit}>© OpenMapTiles © OpenStreetMap</Text>
          )}
          {!mapImage && <ActivityIndicator style={styles.loading} color={colors.primary} />}
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.texts}>
          <Text style={styles.title} numberOfLines={2}>
            {memory.title}
          </Text>
          <Text style={styles.meta} numberOfLines={2}>
            {showMap && memory.place_name ? `${date} · ${memory.place_name}` : date}
          </Text>
        </View>
        <Text style={styles.brand}>Mapsake</Text>
      </View>
    </View>
  );
}

type SnapshotProps = {
  latitude: number;
  longitude: number;
  onDone: (uri: string) => void;
  onFail: () => void;
};

function MapSnapshot({ latitude, longitude, onDone, onFail }: SnapshotProps) {
  const mapRef = useRef<MapView>(null);
  const region = { latitude, longitude, latitudeDelta: 0.02, longitudeDelta: 0.03 };

  // Harita hiç yüklenmezse (ör. internet yok) sonsuza dek bekleme
  const failRef = useRef(onFail);
  useEffect(() => {
    failRef.current = onFail;
  }, [onFail]);
  useEffect(() => {
    const timer = setTimeout(() => failRef.current(), SNAPSHOT_TIMEOUT);
    return () => clearTimeout(timer);
  }, []);

  async function take() {
    try {
      // base64: 'file' seçilse belgeler klasöründe her seferinde bir dosya birikirdi
      const image = await mapRef.current?.takeSnapshot({
        region,
        format: 'jpg',
        quality: 0.9,
        result: 'base64',
      });
      if (image) onDone(image.startsWith('data:') ? image : `data:image/jpeg;base64,${image}`);
    } catch (error) {
      console.warn('[paylaşım] harita resmi alınamadı', String(error));
      onFail();
    }
  }

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      scrollEnabled={false}
      zoomEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
      // iPhone resmi arka planda kendisi hazırlar; Android ekrandaki haritanın yüklenmesini bekler
      onMapReady={Platform.OS === 'ios' ? take : undefined}
      onMapLoaded={Platform.OS === 'android' ? take : undefined}
    />
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface },
  pin: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: PIN_SIZE,
  },
  credit: {
    position: 'absolute',
    right: 4,
    bottom: 2,
    fontSize: 9,
    color: colors.text,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  loading: { position: 'absolute', right: spacing.sm, top: spacing.sm },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    padding: spacing.md,
  },
  texts: { flex: 1, gap: 4 },
  title: { fontSize: fontSize.display, fontWeight: '700', color: colors.text },
  meta: { fontSize: fontSize.caption, lineHeight: 18, color: colors.textMuted },
  brand: { fontSize: fontSize.caption, fontWeight: '700', color: colors.primary },
});
