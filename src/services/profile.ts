import type { User } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { toError } from '@/services/auth';
import { supabase } from '@/services/supabase';

// Profil fotoğrafı. Hangi dosya olduğu hesabın içinde (user_metadata) yazar; telefon değişse de geri gelir.
// Dosyanın kendisi buluttaki özel "photos" deposunda, bir kopyası telefondadır (internetsiz de görünsün).

/** Buluttaki yolu: "<user_id>/avatar-<uuid>.jpg" */
export function avatarPathOf(user: User): string | null {
  const value: unknown = user.user_metadata?.avatar_path;
  // Yalnızca kendi klasöründeki, beklenen biçimdeki yolu kabul et
  return typeof value === 'string' && /^[\w-]+\/avatar-[\w-]+\.jpg$/.test(value) ? value : null;
}

async function saveMetadata(data: { avatar_path: string | null }) {
  const { error } = await supabase.auth.updateUser({ data });
  if (error) throw toError(error);
}

// ---------------------------------------------------------------------------
// Profil fotoğrafı
// ---------------------------------------------------------------------------

function localAvatar(path: string) {
  const folder = new Directory(Paths.document, 'avatars');
  if (!folder.exists) folder.create({ intermediates: true });
  return new File(folder, path.split('/')[1]);
}

/** Telefondaki kopyanın adresi; kopya yoksa (ör. yeni telefon) önce buluttan indirir. */
export async function loadAvatar(path: string): Promise<string> {
  const file = localAvatar(path);
  if (!file.exists) {
    const { data, error } = await supabase.storage.from('photos').createSignedUrl(path, 60);
    if (error) throw error;
    await File.downloadFileAsync(data.signedUrl, file);
  }
  return file.uri;
}

/** Galeriden kare kırpılmış bir fotoğraf seçtirir. Vazgeçilirse null. */
export async function pickAvatar(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.6,
  });
  return result.canceled ? null : result.assets[0].uri;
}

/** Yeni fotoğrafı yükler, hesaba bağlar ve eskisini siler. */
export async function saveAvatar(user: User, pickedUri: string) {
  const path = `${user.id}/avatar-${randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from('photos')
    .upload(path, await new File(pickedUri).arrayBuffer(), { contentType: 'image/jpeg' });
  if (error) {
    if (__DEV__) console.log('[profil fotoğrafı]', error.name, error.message);
    throw new Error('Fotoğraf yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.');
  }
  try {
    await new File(pickedUri).copy(localAvatar(path));
    await saveMetadata({ avatar_path: path });
  } catch (reason) {
    await deleteAvatarFiles(path); // yarım kalan fotoğraf ortada kalmasın
    throw reason;
  }
  await deleteAvatarFiles(avatarPathOf(user));
}

export async function removeAvatar(user: User) {
  await saveMetadata({ avatar_path: null });
  await deleteAvatarFiles(avatarPathOf(user));
}

/** Artık kullanılmayan fotoğrafı siler. Başaramazsa profil yine doğru olduğu için hata göstermeyiz. */
async function deleteAvatarFiles(path: string | null) {
  if (!path) return;
  try {
    const file = localAvatar(path);
    if (file.exists) file.delete();
    const { error } = await supabase.storage.from('photos').remove([path]);
    if (error) throw error;
  } catch (error) {
    console.warn('[eski profil fotoğrafı silinemedi]', String(error));
  }
}
