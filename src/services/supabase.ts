import 'expo-sqlite/localStorage/install'; // oturumu telefonda saklamak için localStorage sağlar

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// Bulut bağlantısı. Adres ve anahtar .env.local dosyasından gelir (GitHub'a gitmez).
// Buradaki "publishable" anahtar uygulamanın içinde durabilir: verileri koruyan şey anahtar değil,
// veritabanındaki "herkes yalnızca kendi kayıtlarını görür" kurallarıdır (RLS).
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** .env.local doldurulmuş mu? Doldurulmadıysa uygulama yalnızca telefondaki verilerle çalışır. */
export const isCloudConfigured = !!url && !!key;

/** Oturumun telefonda saklandığı ad. */
export const AUTH_STORAGE_KEY = 'mapsake-auth';

// Takılı kalan bir istek yedeklemeyi sonsuza dek bekletmesin: 2 dakikada cevap gelmezse vazgeç
const fetchWithTimeout: typeof fetch = async (input, init) => {
  if (init?.signal) return fetch(input, init);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

export const supabase = createClient(
  // Ayar yoksa uygulama açılışta çökmesin diye geçersiz bir adres veriyoruz
  url || 'https://ayarlanmadi.invalid',
  key || 'ayarlanmadi',
  {
    global: { fetch: fetchWithTimeout },
    auth: {
      storage: localStorage,
      storageKey: AUTH_STORAGE_KEY,
      autoRefreshToken: isCloudConfigured,
      persistSession: true, // uygulama kapanıp açılınca giriş açık kalsın
      detectSessionInUrl: false, // yalnızca web siteleri için gerekli
    },
  },
);

// Oturum anahtarı yaklaşık saatte bir yenilenir; bunu yalnızca uygulama ekrandayken yap
if (isCloudConfigured) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
