import Supercluster, { type ClusterFeature, type PointFeature } from 'supercluster';
import type { Region } from 'react-native-maps';

// Kümeleme: birbirine yakın pinleri tek bir balonda topla.
// Supercluster, noktaları haritanın her yakınlaştırma seviyesi için önceden gruplar;
// biz de ekranda görünen alanı ve yakınlaştırmayı verip "şu an ne çizilmeli?" diye soruyoruz.

/** Her noktada taşıdığımız bilgi. */
export type PointProps = { id: string; cover: string | null; happenedAt: string };
/** Kümede taşıdığımız bilgi: içindeki en yeni anının kapağı (balonda o görünür). */
export type ClusterProps = { cover: string | null; happenedAt: string };

export type MapItem = ClusterFeature<ClusterProps> | PointFeature<PointProps>;

export type Locatable = {
  id: string;
  latitude: number;
  longitude: number;
  cover_path: string | null;
  happened_at: string;
};

export function buildIndex(memories: Locatable[]) {
  const index = new Supercluster<PointProps, ClusterProps>({
    radius: 60, // pinler ekranda 60 pikselden yakınsa birleşir (pinimiz ~52 piksel)
    maxZoom: 17, // bundan fazla yakınlaşınca artık birleştirme
    map: (p) => ({ cover: p.cover, happenedAt: p.happenedAt }),
    reduce: (acc, p) => {
      // Kapağı görünen anı öne geçsin (kilitli anıların kapağı yok); ikisi de aynıysa en yenisi
      const better = !!p.cover === !!acc.cover ? p.happenedAt > acc.happenedAt : !!p.cover;
      if (better) {
        acc.cover = p.cover;
        acc.happenedAt = p.happenedAt;
      }
    },
  });
  index.load(
    memories.map((m) => ({
      type: 'Feature' as const,
      // GeoJSON sırası: önce boylam (longitude), sonra enlem (latitude)
      geometry: { type: 'Point' as const, coordinates: [m.longitude, m.latitude] },
      properties: { id: m.id, cover: m.cover_path, happenedAt: m.happened_at },
    })),
  );
  return index;
}

/** Haritanın görünen alanından supercluster'ın istediği kutu ve yakınlaştırma seviyesi. */
export function queryFor(region: Region | null) {
  if (!region) return { bbox: [-180, -85, 180, 85] as [number, number, number, number], zoom: 2 };
  const { latitude, longitude, latitudeDelta, longitudeDelta } = region;
  // Dünya 256 piksellik karolarla çizilir; her seviyede genişlik iki katına çıkar
  const zoom = Math.max(0, Math.min(20, Math.round(Math.log2(360 / longitudeDelta))));
  const west = longitude - longitudeDelta / 2;
  const east = longitude + longitudeDelta / 2;
  const wraps = west < -180 || east > 180; // tarih değiştirme çizgisini aşıyorsa tüm boylamları al
  return {
    bbox: [
      wraps ? -180 : west,
      Math.max(-85, latitude - latitudeDelta / 2),
      wraps ? 180 : east,
      Math.min(85, latitude + latitudeDelta / 2),
    ] as [number, number, number, number],
    zoom,
  };
}

export const isCluster = (item: MapItem): item is ClusterFeature<ClusterProps> =>
  'cluster' in item.properties && item.properties.cluster === true;
