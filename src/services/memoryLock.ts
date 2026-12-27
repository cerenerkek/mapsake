import * as LocalAuthentication from 'expo-local-authentication';
import { useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { maskLocked } from '@/db/locked';
import type { MemoryListItem } from '@/db/memories';

// Kilitli anıların anahtarı. Kilidi telefon açar: yüz tanıma, parmak izi ya da telefonun şifresi.
// Bir kez açılınca bütün kilitli anılar görünür; uygulamadan çıkınca hepsi yeniden kilitlenir.
// Parmak izi ve yüz bilgisi uygulamaya hiç gelmez, telefon yalnızca "doğru kişi" der.

let unlocked = false;
let asking: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function setUnlocked(value: boolean) {
  if (unlocked === value) return;
  unlocked = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useUnlocked = () => useSyncExternalStore(subscribe, () => unlocked);

export const lockMemories = () => setUnlocked(false);

// Yalnızca 'background': 'inactive' kilit penceresi açılırken de gelir, o an kilitlersek hiç açılamaz
AppState.addEventListener('change', (state) => {
  if (state === 'background') lockMemories();
});

/** Telefonda ekran kilidi (şifre, parmak izi ya da yüz) kurulu mu? Yoksa anı kilitlenemez. */
export async function canLock() {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level !== LocalAuthentication.SecurityLevel.NONE;
}

/** Telefonun doğrulama penceresini açar. Aynı anda iki pencere açılmaz. */
export function unlockMemories(): Promise<boolean> {
  asking ??= LocalAuthentication.authenticateAsync({
    promptMessage: 'Kilitli anılarını aç',
    cancelLabel: 'Vazgeç',
  })
    .then((result) => {
      if (result.success) setUnlocked(true);
      else console.log('[kilit] açılmadı:', result.error);
      return result.success;
    })
    .finally(() => {
      asking = null;
    });
  return asking;
}

/** Listeler için: kilit kapalıyken kilitli anıların içeriğini gizler. */
export function useMasked<T extends MemoryListItem>(memories: T[] | null) {
  const open = useUnlocked();
  return useMemo(() => (memories ? maskLocked(memories, open) : null), [memories, open]);
}
