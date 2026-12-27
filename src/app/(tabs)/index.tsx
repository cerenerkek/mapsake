import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { buildIndex, isCluster, queryFor } from '@/components/map/clusters';
import MapView, { type Region } from '@/components/map/maps';
import { MemoryPreview } from '@/components/map/MemoryPreview';
import { PhotoMarker } from '@/components/map/PhotoMarker';
import { onMemoriesChanged } from '@/db/changes';
import { listMemoriesWithCover, type MemoryListItem } from '@/db/memories';
import { useOwnerId } from '@/services/auth';
import { useMasked } from '@/services/memoryLock';
import { useSyncState } from '@/sync';
import { colors, fontSize, radius, spacing } from '@/theme';

type Located = MemoryListItem & { latitude: number; longitude: number };

const hasLocation = (m: MemoryListItem): m is Located =>
  m.latitude !== null && m.longitude !== null;

// Pinler ekranın kenarına yapışmasın: üstte durum çubuğu, altta önizleme kartı payı
const EDGE_PADDING = { top: 100, right: 60, bottom: 140, left: 60 };
// Bir kümedeki anılar bundan daha az yayılmışsa (~50 m) aynı yer sayılır: yakınlaştırmak yerine hepsini göster
const SAME_PLACE = 0.0005;

// 🗺 Harita sekmesi (açılışta ilk görünen ekran).
// Her anı kapak fotoğrafıyla bir pin; yakın pinler sayılı tek balonda toplanır (kümeleme).
// Pine dokununca altta önizleme kartı açılır; kümeye dokununca harita o bölgeye yakınlaşır.
export default function MapScreen() {
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const restoring = useSyncState().phase === 'downloading';
  const mapRef = useRef<MapView>(null);
  const [rows, setRows] = useState<MemoryListItem[] | null>(null);
  const memories = useMasked(rows);
  const [mapReady, setMapReady] = useState(false);
  const [region, setRegion] = useState<Region | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const fittedKey = useRef(''); // en son hangi anı listesine göre sığdırdık

  // Sekmeye her gelindiğinde anıları yeniden oku (yeni anı eklenmiş olabilir)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const read = () =>
        listMemoriesWithCover(db, ownerId)
          .then((list) => {
            if (active) setRows(list);
          })
          .catch((error) => console.error('[harita]', error));
      read();
      const stopListening = onMemoriesChanged(read);
      return () => {
        active = false;
        stopListening();
      };
    }, [db, ownerId]),
  );

  const located = useMemo(() => (memories ?? []).filter(hasLocation), [memories]);
  const byId = useMemo(() => new Map(located.map((m) => [m.id, m])), [located]);
  const index = useMemo(() => buildIndex(located), [located]);
  const missing = (memories?.length ?? 0) - located.length;
  const locatedKey = located.map((m) => `${m.id}@${m.latitude},${m.longitude}`).join('|');

  // Şu anki görünüm için çizilecek pinler ve kümeler
  const { bbox, zoom } = queryFor(region);
  const items = index.getClusters(bbox, zoom);

  // Önizlemedeki anılar (silinmiş ya da artık listede olmayanlar düşer)
  const selected = (selectedIds ?? []).map((id) => byId.get(id)).filter((m): m is Located => !!m);

  // Bütün pinler ekrana sığsın. Yalnızca anı listesi değiştiğinde yap ki
  // kullanıcının kendi yakınlaştırması sekme değiştirince bozulmasın.
  useEffect(() => {
    if (!mapReady || located.length === 0 || fittedKey.current === locatedKey) return;
    fittedKey.current = locatedKey;
    fitTo(located);
  }, [mapReady, located, locatedKey]);

  function fitTo(points: { latitude: number; longitude: number }[]) {
    if (points.length === 1) {
      const [only] = points;
      mapRef.current?.animateToRegion(
        { latitude: only.latitude, longitude: only.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 },
        500,
      );
    } else {
      mapRef.current?.fitToCoordinates(points, { edgePadding: EDGE_PADDING, animated: true });
    }
  }

  function handleClusterPress(clusterId: number) {
    const leaves = index.getLeaves(clusterId, Infinity);
    const ids = new Set(leaves.map((leaf) => leaf.properties.id));
    const points = located.filter((m) => ids.has(m.id)); // located zaten en yeniden eskiye sıralı
    const lats = points.map((p) => p.latitude);
    const lngs = points.map((p) => p.longitude);
    const spread = Math.max(
      Math.max(...lats) - Math.min(...lats),
      Math.max(...lngs) - Math.min(...lngs),
    );
    if (spread < SAME_PLACE) {
      // Hepsi aynı yerde: yakınlaştırmak işe yaramaz, kartları göster (en yeni önce)
      setSelectedIds(points.map((p) => p.id));
    } else {
      setSelectedIds(null);
      fitTo(points);
    }
  }

  if (memories !== null && memories.length === 0 && restoring) {
    return (
      <EmptyState
        icon="cloud-download-outline"
        title="Anıların geri geliyor…"
        description="Buluttaki anıların bu telefona indiriliyor."
      />
    );
  }

  if (memories !== null && memories.length === 0) {
    return (
      <EmptyState
        icon="map-outline"
        title="İlk anını bırak 📍"
        description="Anıların burada, haritada kapak fotoğraflarıyla görünecek. Aşağıdaki ➕ ile başla."
      />
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        onMapReady={() => setMapReady(true)}
        onRegionChangeComplete={setRegion}
        onPress={(e) => {
          // Android'de pine dokunmak haritaya da dokunma sayılır; onu yok say
          if (e.nativeEvent.action !== 'marker-press') setSelectedIds(null);
        }}
        showsPointsOfInterests={false}
        toolbarEnabled={false}>
        {items.map((item) => {
          const [longitude, latitude] = item.geometry.coordinates;
          if (isCluster(item)) {
            const { cluster_id, point_count, cover } = item.properties;
            return (
              <PhotoMarker
                key={`cluster-${cluster_id}-${cover}`}
                id={`cluster-${cluster_id}`}
                latitude={latitude}
                longitude={longitude}
                coverPath={cover}
                count={point_count}
                onPress={() => handleClusterPress(cluster_id)}
              />
            );
          }
          const { id, cover } = item.properties;
          return (
            <PhotoMarker
              key={`${id}-${cover}`} // kilit açılınca fotoğraflı pin baştan çizilsin
              id={id}
              latitude={latitude}
              longitude={longitude}
              coverPath={cover}
              onPress={() => setSelectedIds([id])}
            />
          );
        })}
      </MapView>

      {missing > 0 && (
        <SafeAreaView edges={['top']} style={styles.bannerWrap} pointerEvents="none">
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              {missing} anının konumu yok · Zaman sekmesinde görünüyor
            </Text>
          </View>
        </SafeAreaView>
      )}

      {selected.length > 0 && (
        <MemoryPreview
          memories={selected}
          onClose={() => setSelectedIds(null)}
          onOpen={(m) => router.push({ pathname: '/memory/[id]', params: { id: m.id } })}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bannerWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  banner: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  bannerText: {
    fontSize: fontSize.caption,
    color: colors.text,
  },
});
