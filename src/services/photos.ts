import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

// Fotoğraf çekme, galeriden seçme ve fotoğrafları kalıcı klasöre kopyalama.

/** Bir anıya en fazla kaç fotoğraf eklenebilir. */
export const MAX_PHOTOS = 10;

/** Seçiciden gelen, henüz kaydedilmemiş fotoğraf. `uri` geçici (önbellek) klasörü gösterir. */
export type PickedPhoto = {
  uri: string;
  width: number;
  height: number;
  exif: Record<string, unknown> | null;
  /** Galerideki kaydın kimliği (yalnızca galeriden seçilenlerde). Konumu buradan okuyacağız. */
  assetId: string | null;
  /** Düzenlemede: zaten kayıtlı fotoğrafın veritabanı id'si ve göreli yolu. Yeni fotoğraflarda yok. */
  savedId?: string;
  savedPath?: string;
};

export type TakePhotoResult =
  | { status: 'ok'; photo: PickedPhoto }
  | { status: 'canceled' }
  | { status: 'denied' };

// Seçicinin ortak ayarları: yalnızca fotoğraf, JPEG %80 kalite, EXIF bilgisiyle birlikte.
const BASE_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.8,
  exif: true,
};

function toPickedPhoto(asset: ImagePicker.ImagePickerAsset): PickedPhoto {
  return {
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
    exif: asset.exif ?? null,
    assetId: asset.assetId ?? null,
  };
}

/** Kamera iznini ister, kamerayı açar ve çekilen fotoğrafı döndürür. */
export async function takePhoto(): Promise<TakePhotoResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    return { status: 'denied' };
  }

  const result = await ImagePicker.launchCameraAsync(BASE_OPTIONS);
  if (result.canceled) {
    return { status: 'canceled' };
  }
  return { status: 'ok', photo: toPickedPhoto(result.assets[0]) };
}

/**
 * Galeriyi çoklu seçim moduyla açar. `limit` en fazla kaç fotoğraf seçilebileceği.
 * Sistem seçicisi kullanıldığı için galeri izni gerekmez; kullanıcı yalnızca seçtiklerini paylaşır.
 */
export async function pickFromGallery(limit: number): Promise<PickedPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    ...BASE_OPTIONS,
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true, // seçim sırasına göre numaralandırır; ilk seçilen kapak olur
  });
  if (result.canceled) {
    return [];
  }
  return result.assets.slice(0, limit).map(toPickedPhoto);
}

// ---------------------------------------------------------------------------
// Kalıcı kayıt (Bölüm 10'da kullanılacak)
// ---------------------------------------------------------------------------

const PHOTOS_FOLDER = 'photos';

/**
 * Geçici fotoğrafı uygulamanın kalıcı belgeler klasörüne kopyalar.
 * Veritabanına yazılacak **göreli yolu** döndürür (ör. "photos/3f2a....jpg").
 *
 * Neden göreli yol? iPhone, uygulama güncellendiğinde belgeler klasörünün tam yolunu değiştirebilir.
 * Tam yolu saklarsak eski fotoğraflar "bulunamadı" olur. Göreli yolu her seferinde güncel klasörle birleştiriyoruz.
 */
export async function persistPhoto(tempUri: string): Promise<string> {
  const folder = new Directory(Paths.document, PHOTOS_FOLDER);
  if (!folder.exists) {
    folder.create({ intermediates: true });
  }

  const relativePath = `${PHOTOS_FOLDER}/${randomUUID()}.jpg`;
  const destination = new File(Paths.document, relativePath);
  await new File(tempUri).copy(destination);
  return relativePath;
}

/** Kalıcı klasördeki bir fotoğrafı siler (kaydetme yarıda kalırsa sahipsiz dosya bırakmamak için). */
export function deletePersistedPhoto(relativePath: string) {
  try {
    const file = new File(Paths.document, relativePath);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('[fotoğraf silinemedi]', relativePath, error);
  }
}

/** Veritabanındaki göreli yoldan, ekranda gösterilebilecek tam dosya adresini üretir. */
export function photoFileUri(relativePath: string) {
  return new File(Paths.document, relativePath).uri;
}
