import type { AuthError, User } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { lockMemories } from '@/services/memoryLock';
import { AUTH_STORAGE_KEY, isCloudConfigured, supabase } from '@/services/supabase';
import { usernameOf } from '@/services/username';

// Oturum: kim giriş yapmış? Her ekran useAuth() ile öğrenir.
// Giriş yapılmamışsa kök düzen (_layout.tsx) yalnızca giriş ekranını gösterir.
// İlk giriş internet ister; sonrasında uygulama internetsiz de açılır.

type AuthState = { user: User | null };

const AuthContext = createContext<AuthState>({ user: null });

/**
 * Telefonda kayıtlı oturumdaki kullanıcı. İnternetsiz açılışta oturum anahtarı yenilenemez ve
 * kütüphane "oturum yok" der; ama kayıt silinmemiştir. O durumda kullanıcı çıkış yapmış görünmesin.
 */
function storedUser(): User | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? ((JSON.parse(raw) as { user?: User }).user ?? null) : null;
  } catch {
    return null;
  }
}

/** Kullanıcı adı olmayan (eski deneme) hesapları giriş yapmış saymayız: her hesabın bir adı olmalı. */
const withUsername = (user: User | null) => (user && usernameOf(user) ? user : null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Kayıtlı oturum hemen okunur; böylece giriş yapmış biri açılışta giriş ekranını bir an bile görmez
  const [state, setState] = useState<AuthState>(() => ({ user: withUsername(storedUser()) }));

  useEffect(() => {
    if (!isCloudConfigured) return;
    // Açılışta bir kez, sonra her giriş ve çıkışta çağrılır.
    // Gerçek çıkışta kayıt önce silindiği için storedUser() null döner.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ user: withUsername(session?.user ?? storedUser()) });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export const useAuth = () => use(AuthContext);

/** Anıların sahibi: giriş yapan hesabın kimliği. (Supabase'siz geliştirme kopyasında "local".) */
export const useOwnerId = () => useAuth().user?.id ?? 'local';

// ---------------------------------------------------------------------------
// İşlemler. Hata olursa Türkçe mesajlı bir Error fırlatırlar.
// ---------------------------------------------------------------------------

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Kullanıcı adı ya da şifre hatalı.',
  email_not_confirmed: 'E-postanı henüz onaylamadın. Gelen kutundaki bağlantıya dokun.',
  user_already_exists: 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.',
  email_exists: 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.',
  email_address_invalid: 'Bu e-posta adresi geçerli değil.',
  weak_password: 'Şifre çok zayıf. Daha uzun bir şifre dene.',
  over_email_send_rate_limit: 'Çok fazla e-posta istendi. Bir süre sonra tekrar dene.',
  over_request_rate_limit: 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.',
  signup_disabled: 'Yeni üyelik şu anda kapalı.',
};

const OFFLINE = 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.';

export function toError(error: AuthError) {
  if (__DEV__) console.log('[oturum hatası]', error.name, error.code, error.message);
  if (error.name === 'AuthRetryableFetchError') {
    return new Error(OFFLINE);
  }
  return new Error(MESSAGES[error.code ?? ''] ?? `Bir sorun oluştu: ${error.message}`);
}

/** 0002_usernames.sql'deki fonksiyonların hataları. */
function rpcError(error: { code: string; message: string }) {
  if (__DEV__) console.log('[oturum hatası]', error.code, error.message);
  if (error.message.includes('too_many_attempts')) {
    return new Error('Çok fazla hatalı deneme yapıldı. 15 dakika sonra tekrar dene.');
  }
  if (error.code === 'PGRST202') {
    return new Error('Sunucu kurulumu eksik: 0002_usernames.sql çalıştırılmamış.');
  }
  return new Error(error.code ? `Bir sorun oluştu: ${error.message}` : OFFLINE);
}

/** Kullanıcı adı ve şifreyle giriş. Sunucu, şifre doğruysa hesabın e-postasını verir; giriş onunla yapılır. */
export async function signIn(username: string, password: string) {
  const { data: email, error: lookupError } = await supabase.rpc('email_for_login', {
    p_username: username,
    p_password: password,
  });
  if (lookupError) throw rpcError(lookupError);
  if (typeof email !== 'string') throw new Error(MESSAGES.invalid_credentials);

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw toError(error);
}

/** Üye olur. 'confirm': e-posta onayı gerekiyor · 'signedIn': doğrudan giriş yapıldı. */
export async function signUp(
  email: string,
  password: string,
  username: string,
): Promise<'signedIn' | 'confirm'> {
  const { data: available, error: checkError } = await supabase.rpc('username_available', {
    p_username: username,
  });
  if (checkError) throw rpcError(checkError);
  if (!available) throw new Error('Bu kullanıcı adı alınmış. Başka bir ad dene.');

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username } },
  });
  if (error) throw toError(error);
  // Adres zaten kayıtlıysa Supabase hata vermek yerine kimliksiz bir kullanıcı döndürür
  if (!data.session && data.user?.identities?.length === 0) {
    throw new Error(MESSAGES.user_already_exists);
  }
  return data.session ? 'signedIn' : 'confirm';
}

/** Yalnızca bu telefondan çıkış yapar. Anılar telefonda kalır. */
export async function signOut() {
  lockMemories();
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  // İnternetsizken sunucuya haber verilemez ama telefondaki oturum yine kapanır
  if (error && error.name !== 'AuthRetryableFetchError') throw toError(error);
}
