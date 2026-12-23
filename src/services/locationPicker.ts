import { router } from 'expo-router';

import type { MemoryLocation } from '@/services/location';

// Form ekranı ile "Konum seç" ekranı arasındaki köprü.
// Form `await pickLocation(...)` der; seçme ekranı kapanınca seçilen konum (ya da vazgeçildiyse null) döner.
// Konumu URL parametresiyle taşımak yerine böyle yapıyoruz: hem geri dönüş değeri alabiliyoruz hem de kod basit kalıyor.

let pending: ((location: MemoryLocation | null) => void) | null = null;
let initial: MemoryLocation | null = null;

/** Seçme ekranını açar. Kullanıcı "Kullan" derse konumu, vazgeçerse null döndürür. */
export function pickLocation(start: MemoryLocation | null): Promise<MemoryLocation | null> {
  pending?.(null); // yarım kalmış eski bir seçim varsa kapat
  initial = start;
  return new Promise((resolve) => {
    pending = resolve;
    router.push('/memory/pick-location');
  });
}

/** Seçme ekranı açılırken başlangıç konumunu okur. */
export function pickerInitialLocation() {
  return initial;
}

/** Seçme ekranı kapanırken çağrılır. İkinci çağrı bir şey yapmaz. */
export function finishPick(location: MemoryLocation | null) {
  const resolve = pending;
  pending = null;
  resolve?.(location);
}
