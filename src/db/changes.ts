// Küçük haberler. Bir yer "oldu" der, ilgilenen yerler dinler.

function createSignal() {
  const listeners = new Set<() => void>();
  return {
    on(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify() {
      listeners.forEach((listener) => listener());
    },
  };
}

const memoriesChanged = createSignal();
const localEdit = createSignal();

/** Ekrandaki anılar arka planda değişti (ör. yedeklendi, bir hesaba eklendi): ekranlar yeniden okusun. */
export const onMemoriesChanged = memoriesChanged.on;
export const notifyMemoriesChanged = memoriesChanged.notify;

/** Kullanıcı bir anıyı ekledi, düzenledi ya da sildi: yedeklenecek bir şey var. */
export const onLocalEdit = localEdit.on;
export const notifyLocalEdit = localEdit.notify;
