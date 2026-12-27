import { Marker } from './maps.android';
import type { Stop } from './RouteMap';

// NumberMarker.tsx'in Android karşılığı.
export function NumberMarker({ stop, onPress }: { stop: Stop; onPress: () => void }) {
  return (
    <Marker
      identifier={stop.id}
      coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
      look={{ kind: 'number', number: stop.number }}
      onPress={onPress}
    />
  );
}
