import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme';

import MapView, { Polyline } from './maps';
import { NumberMarker } from './NumberMarker';

export type Stop = { id: string; number: number; latitude: number; longitude: number };

/** Bütün durakları içine alan görünüm, kenarlarda biraz boşlukla. */
function regionOf(stops: Stop[]) {
  const lats = stops.map((s) => s.latitude);
  const lngs = stops.map((s) => s.longitude);
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const [west, east] = [Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.min(120, Math.max(0.02, (north - south) * 1.5)),
    longitudeDelta: Math.min(300, Math.max(0.02, (east - west) * 1.4)),
  };
}

// Gezinin haritası: duraklar tarih sırasıyla numaralı, aralarında rota çizgisi.
export function RouteMap({ stops, onPress }: { stops: Stop[]; onPress: (id: string) => void }) {
  const route = useMemo(
    () => stops.map(({ latitude, longitude }) => ({ latitude, longitude })),
    [stops],
  );
  return (
    <MapView style={StyleSheet.absoluteFill} initialRegion={regionOf(stops)} toolbarEnabled={false}>
      {stops.length > 1 && (
        <Polyline
          coordinates={route}
          strokeColor={colors.primary}
          strokeWidth={4}
          lineJoin="round"
        />
      )}
      {stops.map((stop) => (
        <NumberMarker key={`${stop.id}-${stop.number}`} stop={stop} onPress={() => onPress(stop.id)} />
      ))}
    </MapView>
  );
}
