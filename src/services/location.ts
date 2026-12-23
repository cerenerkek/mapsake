import * as Location from 'expo-location';
import { Asset, requestPermissionsAsync as requestMediaPermissionsAsync } from 'expo-media-library';

import type { LocationSource } from '@/db/types';
import type { PickedPhoto } from '@/services/photos';

// Bir anının konumunu bulan yardımcılar. Sıra:
//   1) Fotoğrafın EXIF'indeki GPS (Android çoğu zaman verir)
//   2) Fotoğrafın galerideki kaydı (iPhone seçicisi EXIF'ten GPS'i siliyor, ama galeri kaydında konum duruyor)
//   3) Telefonun şu anki konumu
//   4) Hiçbiri yoksa kullanıcı haritadan seçer (Bölüm 12)

export type Coords = { latitude: number; longitude: number };

export type MemoryLocation = Coords & {
  source: LocationSource;
  placeName: string | null;
};

export type FindLocationResult =
  | { status: 'found'; location: MemoryLocation }
  | { status: 'denied' } // fotoğraflarda konum yok ve konum izni verilmedi
  | { status: 'none' }; // fotoğraflarda konum yok ve telefonun konumu alınamadı

/** Geçerli bir koordinat mı? (0,0 "konum yok" demektir: Afrika açıklarında okyanus) */
function isValid(c: Coords | null | undefined): c is Coords {
  return (
    !!c &&
    Number.isFinite(c.latitude) &&
    Number.isFinite(c.longitude) &&
    Math.abs(c.latitude) <= 90 &&
    Math.abs(c.longitude) <= 180 &&
    !(c.latitude === 0 && c.longitude === 0)
  );
}

// ---------------------------------------------------------------------------
// 1) EXIF GPS
// ---------------------------------------------------------------------------

/** GPS değeri sayı (41.02) ya da kesirli metin ("41/1,1/1,3000/100" = derece, dakika, saniye) olabilir. */
function toDegrees(value: unknown): number | null {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return null;
  const parts = value.split(',').map((part) => {
    const [num, den = '1'] = part.trim().split('/');
    return Number(num) / Number(den);
  });
  if (parts.some((n) => !Number.isFinite(n))) return null;
  const [deg = 0, min = 0, sec = 0] = parts;
  return deg + min / 60 + sec / 3600;
}

/** Güney (S) ve batı (W) yarımküre eksi işaretlidir. */
function withRef(value: number | null, ref: unknown) {
  if (value === null) return null;
  return ref === 'S' || ref === 'W' ? -Math.abs(value) : value;
}

export function exifCoords(exif: PickedPhoto['exif']): Coords | null {
  if (!exif) return null;
  // iPhone: { "{GPS}": { Latitude, LatitudeRef, ... } } · Android: { GPSLatitude, GPSLatitudeRef, ... }
  const gps = exif['{GPS}'] as Record<string, unknown> | undefined;
  const coords = gps
    ? {
        latitude: withRef(toDegrees(gps.Latitude), gps.LatitudeRef),
        longitude: withRef(toDegrees(gps.Longitude), gps.LongitudeRef),
      }
    : {
        latitude: withRef(toDegrees(exif.GPSLatitude), exif.GPSLatitudeRef),
        longitude: withRef(toDegrees(exif.GPSLongitude), exif.GPSLongitudeRef),
      };
  if (coords.latitude === null || coords.longitude === null) return null;
  const result = { latitude: coords.latitude, longitude: coords.longitude };
  return isValid(result) ? result : null;
}

// ---------------------------------------------------------------------------
// 2) Galeri kaydı
// ---------------------------------------------------------------------------

/** Galeri kaydından konum okur. Galeri izni gerekir; verilmezse ya da kayıt bulunamazsa null. */
async function assetCoords(assetId: string): Promise<Coords | null> {
  try {
    const location = await new Asset(assetId).getLocation();
    return isValid(location) ? location : null;
  } catch (error) {
    // "Sınırlı erişim"de seçilmemiş fotoğraflar ya da iCloud'da bekleyenler buraya düşebilir
    if (__DEV__) console.log('[konum] galeri kaydı okunamadı', assetId, String(error));
    return null;
  }
}

// ---------------------------------------------------------------------------
// 3) Telefonun konumu
// ---------------------------------------------------------------------------

type DeviceResult = { status: 'ok'; coords: Coords } | { status: 'denied' } | { status: 'none' };

export async function deviceCoords(): Promise<DeviceResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };
  try {
    // Son 2 dakikadaki konum yeterli ve anında gelir; yoksa yeni konum ölçülür (birkaç saniye)
    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: 120_000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { status: 'ok', coords: position.coords };
  } catch (error) {
    if (__DEV__) console.log('[konum] telefon konumu alınamadı', String(error));
    return { status: 'none' };
  }
}

// ---------------------------------------------------------------------------
// Yer adı
// ---------------------------------------------------------------------------

/** Koordinattan "Kadıköy, İstanbul" gibi kısa bir yer adı üretir. İnternet yoksa null. */
export async function placeNameFor(coords: Coords): Promise<string | null> {
  try {
    const [address] = await Location.reverseGeocodeAsync(coords);
    if (!address) return null;
    const parts = [address.district, address.city ?? address.region, address.country].filter(
      (p): p is string => !!p,
    );
    const unique = parts.filter((p, i) => parts.indexOf(p) === i);
    return unique.slice(0, 2).join(', ') || null;
  } catch (error) {
    if (__DEV__) console.log('[konum] yer adı bulunamadı', String(error));
    return null;
  }
}

// ---------------------------------------------------------------------------
// Hepsi bir arada
// ---------------------------------------------------------------------------

/** Fotoğraflardan (kapak önce), olmazsa telefondan konum bulur ve yer adını ekler. */
export async function findLocation(photos: PickedPhoto[]): Promise<FindLocationResult> {
  let coords: Coords | null = null;
  let source: LocationSource = 'exif';

  // 1) EXIF: izin gerektirmez, anında
  for (const photo of photos) {
    coords = exifCoords(photo.exif);
    if (coords) break;
  }

  // 2) Galeri kaydı: yalnızca galeriden gelen fotoğraflarda assetId vardır
  const assetIds = photos.map((p) => p.assetId).filter((id): id is string => !!id);
  if (!coords && assetIds.length > 0) {
    const permission = await requestMediaPermissionsAsync(false, ['photo']);
    if (permission.granted) {
      for (const id of assetIds) {
        coords = await assetCoords(id);
        if (coords) break;
      }
    }
  }

  // 3) Telefonun konumu
  if (!coords) {
    const device = await deviceCoords();
    if (device.status !== 'ok') return device;
    coords = device.coords;
    source = 'device';
  }

  const placeName = await placeNameFor(coords);
  return {
    status: 'found',
    location: { latitude: coords.latitude, longitude: coords.longitude, source, placeName },
  };
}
