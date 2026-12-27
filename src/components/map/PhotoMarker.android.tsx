import { photoFileUri } from '@/services/photos';

import { Marker } from './maps.android';

type Props = {
  id: string;
  latitude: number;
  longitude: number;
  coverPath: string | null;
  count?: number;
  onPress?: () => void;
};

// PhotoMarker.tsx'in Android karşılığı: pini harita sayfası çizer, buradan yalnızca bilgisi gider.
export function PhotoMarker({ id, latitude, longitude, coverPath, count, onPress }: Props) {
  return (
    <Marker
      identifier={id}
      coordinate={{ latitude, longitude }}
      look={{ kind: 'photo', uri: coverPath ? photoFileUri(coverPath) : null, count }}
      onPress={onPress}
    />
  );
}
