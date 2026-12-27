import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { colors } from '@/theme';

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
  return (
    <MapView style={StyleSheet.absoluteFill} initialRegion={regionOf(stops)} toolbarEnabled={false}>
      {stops.length > 1 && (
        <Polyline
          coordinates={stops.map(({ latitude, longitude }) => ({ latitude, longitude }))}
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

function NumberMarker({ stop, onPress }: { stop: Stop; onPress: () => void }) {
  // Harita pini resme çevirir; yazı çizilsin diye kısa süre izle, sonra telefonu yorma
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDrawn(true), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Marker
      identifier={stop.id}
      coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={!drawn}
      onPress={onPress}>
      <View style={styles.pin}>
        <Text style={styles.number}>{stop.number}</Text>
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  pin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
  },
  number: { fontSize: 12, fontWeight: '700', color: colors.surface },
});
