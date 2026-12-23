// "Anılar değişti" haberi. Ekranlar öne gelince zaten yeniden okur; bu, ekran açıkken
// arka planda bir şey değiştiğinde (ör. anılar bir hesaba eklendiğinde) kullanılır.

const listeners = new Set<() => void>();

export function onMemoriesChanged(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyMemoriesChanged() {
  listeners.forEach((listener) => listener());
}
