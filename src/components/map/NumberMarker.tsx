import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

import { Marker } from './maps';
import type { Stop } from './RouteMap';

// Rotadaki numaralı durak.
export function NumberMarker({ stop, onPress }: { stop: Stop; onPress: () => void }) {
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
