import { EmptyState } from '@/components/EmptyState';

// 🗺 Harita sekmesi (açılışta ilk görünen ekran). Gün 4'te gerçek harita gelecek.
export default function MapScreen() {
  return (
    <EmptyState
      icon="map-outline"
      title="İlk anını bırak 📍"
      description="Anıların burada, haritada iğne olarak görünecek."
    />
  );
}
