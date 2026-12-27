/**
 * Aynı anda tek yedekleme çalışsın. Çalışırken gelen istekler kaybolmaz: iş bitince
 * en son istekle bir kez daha çalışır (arada eklenen anı da yüklensin diye).
 */
export function createQueue<T>(run: (request: T) => Promise<void>) {
  let running = false;
  let queued: { request: T } | null = null;

  return async (request: T) => {
    queued = { request };
    if (running) return;
    running = true;
    try {
      while (queued) {
        const next: { request: T } = queued;
        queued = null;
        await run(next.request);
      }
    } finally {
      running = false;
    }
  };
}
