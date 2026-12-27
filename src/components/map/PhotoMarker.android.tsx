import { useEffect, useState } from 'react';

import { photoFileUri } from '@/services/photos';

import { Marker } from './maps.android';
import { thumbnailUri } from './thumbnail';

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
  const [thumb, setThumb] = useState<{ path: string; uri: string } | null>(null);

  useEffect(() => {
    if (!coverPath) return;
    let active = true;
    thumbnailUri(coverPath)
      .catch((error) => {
        console.warn('[pin fotoğrafı]', String(error));
        return photoFileUri(coverPath); // küçültülemediyse asıl fotoğrafı dene
      })
      .then((uri) => {
        if (active) setThumb({ path: coverPath, uri });
      });
    return () => {
      active = false;
    };
  }, [coverPath]);

  // null: kilitli anı · '': küçük kopya hazırlanıyor
  const uri = coverPath ? (thumb?.path === coverPath ? thumb.uri : '') : null;
  return (
    <Marker
      identifier={id}
      coordinate={{ latitude, longitude }}
      look={{ kind: 'photo', uri, count }}
      onPress={onPress}
    />
  );
}
