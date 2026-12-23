import type { User } from '@supabase/supabase-js';

// Kullanıcı adı kuralları. Aynı kural sunucuda da var: supabase/migrations/0002_usernames.sql

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

const TURKISH: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };

/** "Ceren Erkek" → "cerenerkek": küçük harf, bitişik; yalnızca a-z, rakam, nokta ve alt çizgi. */
export function normalizeUsername(text: string) {
  return text
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (letter) => TURKISH[letter])
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, USERNAME_MAX);
}

export function usernameOf(user: User): string | null {
  const value: unknown = user.user_metadata?.username;
  return typeof value === 'string' && value ? value : null;
}
