// Veritabanındaki kayıtların TypeScript türleri.
// Sütun adları SQLite'taki gibi snake_case (happened_at), böylece sorgu sonuçları doğrudan bu türlere uyar.

/** Kaydın buluta gidip gitmediği. Gün 7'deki senkron motoru bunu kullanacak. */
export type SyncStatus = 'pending' | 'synced' | 'error';

/** Konumun nereden geldiği: fotoğrafın EXIF bilgisi, telefonun konumu ya da haritadan elle seçim. */
export type LocationSource = 'exif' | 'device' | 'manual';

/** Anıya eklenebilecek duygular. */
export const EMOTIONS = {
  happy: { emoji: '😊', label: 'Mutlu' },
  moved: { emoji: '🥹', label: 'Duygusal' },
  calm: { emoji: '😌', label: 'Huzurlu' },
  excited: { emoji: '🤩', label: 'Heyecanlı' },
  sad: { emoji: '😢', label: 'Hüzünlü' },
} as const;

export type Emotion = keyof typeof EMOTIONS;

export type Memory = {
  id: string;
  title: string;
  note: string | null;
  happened_at: string; // ISO tarih: 2026-12-17T21:30:00.000Z
  latitude: number | null;
  longitude: number | null;
  place_name: string | null;
  location_source: LocationSource | null;
  emotion: Emotion | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null; // dolu ise anı silinmiş sayılır (yumuşak silme)
  sync_status: SyncStatus;
  is_locked: number; // 1 = kilitli (SQLite'ta doğru/yanlış 1/0 olarak durur)
  album: string | null; // seyahat albümünün adı; NULL = albümde değil
  user_id: string | null; // anının sahibi olan hesap; NULL = henüz bir hesaba eklenmemiş
};

export type Photo = {
  id: string;
  memory_id: string;
  local_uri: string; // belgeler klasörüne göre göreli yol (ör. "photos/3f2a.jpg"); tam adres için photoFileUri()
  remote_path: string | null; // buluttaki yolu (Gün 7)
  width: number | null;
  height: number | null;
  sort_order: number;
  taken_at: string | null; // fotoğrafın çekildiği an (EXIF)
  created_at: string;
  sync_status: SyncStatus;
};
