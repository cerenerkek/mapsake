import { routeLength } from '@/db/albums';

// Yakınlık hesabı: "şu an buradayım, yakınımda hangi anılar var?" Telefona bir şey kurmaz, test edilebilir.

export const RADIUS_M = 200;
const DAY = 24 * 60 * 60 * 1000;
const REPEAT_AFTER = 7 * DAY; // her gün önünden geçilen yer her gün hatırlatılmasın

export type NearbyMemory = {
  id: string;
  title: string;
  happened_at: string;
  is_locked: number;
  latitude: number;
  longitude: number;
};
export type Position = { latitude: number; longitude: number; accuracy: number | null };
/** Hangi anı en son ne zaman hatırlatıldı (anı kimliği → zaman) */
export type Reminded = Record<string, number>;

/** Hatırlatılacak anılar, en yakın önce. */
export function findNearby(
  memories: NearbyMemory[],
  position: Position,
  reminded: Reminded,
  now: number,
) {
  // Telefon yerinden emin değilse (ör. ±1 km) yanlış yerde hatırlatma
  if (position.accuracy !== null && position.accuracy > RADIUS_M) return [];
  return memories
    .filter((m) => now - Date.parse(m.happened_at) > DAY) // az önce eklenen anıyı hatırlatma
    .filter((m) => now - (reminded[m.id] ?? 0) > REPEAT_AFTER)
    .map((memory) => ({ memory, meters: routeLength([position, memory]) * 1000 }))
    .filter(({ meters }) => meters <= RADIUS_M)
    .sort((a, b) => a.meters - b.meters)
    .map(({ memory }) => memory);
}

export function nearbyMessage(found: NearbyMemory[]) {
  if (found.length > 1) {
    return {
      title: '📍 Buralarda anıların var',
      body: `Yakınında ${found.length} anın var.`,
      memoryId: null,
    };
  }
  const [only] = found;
  return {
    title: '📍 Burada bir anın var',
    body: only.is_locked === 1 ? 'Kilitli bir anının yakınındasın.' : only.title,
    memoryId: only.id,
  };
}
