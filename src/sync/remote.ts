import { Directory, File, Paths } from 'expo-file-system';

import type { Emotion, LocationSource } from '@/db/types';
import { deletePersistedPhoto, photoFileUri } from '@/services/photos';
import { supabase } from '@/services/supabase';

import type { CloudVersion, Source } from './pull';
import { OfflineError, type Remote } from './push';

// Supabase tarafı: tablolar (memories, photos) ve özel "photos" dosya deposu.

export const PHOTO_BUCKET = 'photos';

type AnyError = { name?: string; code?: string; status?: number; message: string };

/** Bağlantı sorunu ya da geçici sunucu arızası OfflineError olur (sonra yeniden denenir). */
function check(error: AnyError | null) {
  if (!error) return;
  const network =
    error.name === 'StorageUnknownError' ||
    error.code === '' ||
    /network request failed|abort/i.test(error.message);
  if (network || (error.status ?? 0) >= 500) throw new OfflineError(error.message);
  throw new Error(`${error.code ?? error.status ?? ''} ${error.message}`.trim());
}

const PAGE = 1000; // Supabase bir istekte en fazla 1000 satır verir

/** Bulut tarihi "+00:00" ile gelir; telefondaki kayıtlarla aynı biçime çevir (sıralama doğru olsun). */
const iso = (value: string) => new Date(value).toISOString();
const isoOrNull = (value: string | null) => (value ? iso(value) : null);

export function createRemote(userId: string): Remote & Source {
  const pathOf = (photoId: string) => `${userId}/${photoId}.jpg`;

  return {
    async ensureSession() {
      // Süresi dolmuşsa burada yenilenir; internet yoksa oturum gelmez
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id !== userId) throw new OfflineError('oturum yok');
    },

    async saveMemory({ memory: m, tags, people }) {
      const deleted = m.deleted_at !== null;
      const { error } = await supabase.from('memories').upsert({
        id: m.id,
        user_id: userId,
        // Silinen anının içeriği bulutta kalmasın
        title: deleted ? '' : m.title,
        note: deleted ? null : m.note,
        happened_at: m.happened_at,
        latitude: deleted ? null : m.latitude,
        longitude: deleted ? null : m.longitude,
        place_name: deleted ? null : m.place_name,
        location_source: deleted ? null : m.location_source,
        emotion: deleted ? null : m.emotion,
        tags: deleted ? [] : tags,
        people: deleted ? [] : people,
        is_locked: m.is_locked === 1,
        album: deleted ? null : m.album,
        created_at: m.created_at,
        updated_at: m.updated_at,
        deleted_at: m.deleted_at,
      });
      check(error);
    },

    async uploadPhotoFile(photo) {
      const file = new File(photoFileUri(photo.local_uri));
      if (!file.exists) throw new Error(`fotoğraf dosyası bulunamadı: ${photo.local_uri}`);
      const { error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(pathOf(photo.id), await file.arrayBuffer(), {
          contentType: 'image/jpeg',
          upsert: true, // yarım kalmış bir yüklemenin üstüne yazabilsin
        });
      check(error);
    },

    async savePhotos(photos) {
      const { error } = await supabase.from('photos').upsert(
        photos.map((p) => ({
          id: p.id,
          memory_id: p.memory_id,
          user_id: userId,
          storage_path: pathOf(p.id),
          width: p.width,
          height: p.height,
          sort_order: p.sort_order,
          taken_at: p.taken_at,
          created_at: p.created_at,
        })),
      );
      check(error);
    },

    async listPhotoIds(memoryId) {
      const { data, error } = await supabase.from('photos').select('id').eq('memory_id', memoryId);
      check(error);
      return (data ?? []).map((row) => String(row.id));
    },

    async deletePhotos(photoIds) {
      // Önce dosyalar: araya kesinti girerse kayıt durduğu için bir sonraki denemede yeniden silinir
      const files = await supabase.storage.from(PHOTO_BUCKET).remove(photoIds.map(pathOf));
      check(files.error);
      const { error } = await supabase.from('photos').delete().in('id', photoIds);
      check(error);
    },

    async listVersions() {
      const all: CloudVersion[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('memories')
          .select('id, updated_at, deleted_at')
          .order('happened_at', { ascending: false }) // en yeni anılar önce insin
          .order('id')
          .range(from, from + PAGE - 1);
        check(error);
        all.push(...((data ?? []) as CloudVersion[]));
        if ((data?.length ?? 0) < PAGE) return all;
      }
    },

    async fetchMemory(id) {
      const [memory, photos] = await Promise.all([
        supabase.from('memories').select('*').eq('id', id).maybeSingle(),
        supabase.from('photos').select('*').eq('memory_id', id).order('sort_order'),
      ]);
      check(memory.error);
      check(photos.error);
      const m = memory.data;
      if (!m) return null;
      return {
        memory: {
          id,
          title: m.title,
          note: m.note,
          happened_at: iso(m.happened_at),
          latitude: m.latitude,
          longitude: m.longitude,
          place_name: m.place_name,
          location_source: m.location_source as LocationSource | null,
          emotion: m.emotion as Emotion | null,
          is_locked: m.is_locked ? 1 : 0,
          album: m.album ?? null,
          created_at: iso(m.created_at),
          updated_at: iso(m.updated_at),
          deleted_at: isoOrNull(m.deleted_at),
        },
        tags: m.tags,
        people: m.people,
        photos: (photos.data ?? []).map((p) => ({
          id: p.id,
          width: p.width,
          height: p.height,
          sort_order: p.sort_order,
          taken_at: isoOrNull(p.taken_at),
          created_at: iso(p.created_at),
        })),
      };
    },

    async downloadPhoto(photoId) {
      const relativePath = `photos/${photoId}.jpg`;
      const target = new File(Paths.document, relativePath);
      if (target.exists) return relativePath;

      const { data, error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(pathOf(photoId), 300);
      check(error);
      if (!data) throw new Error('indirme adresi alınamadı');

      // Önce geçici klasöre: yarım inen dosya "tamam" sanılmasın
      const temp = new File(Paths.cache, `${photoId}.jpg`);
      if (temp.exists) temp.delete();
      try {
        await File.downloadFileAsync(data.signedUrl, temp);
      } catch (reason) {
        throw new OfflineError(String(reason));
      }
      const folder = new Directory(Paths.document, 'photos');
      if (!folder.exists) folder.create({ intermediates: true });
      await temp.copy(target);
      temp.delete();
      return relativePath;
    },

    deleteLocalFile: deletePersistedPhoto,
  };
}
