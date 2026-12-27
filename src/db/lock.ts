// Kayıt sırası. Bütün ekranlar ve yedekleme aynı veritabanı bağlantısını paylaşır; biri anıyı kaydetmenin
// ortasındayken yedekleme okursa anıyı fotoğrafsız görebilir. Bu kilit işleri sıraya koyar.

let last: Promise<unknown> = Promise.resolve();

export function withDbLock<T>(work: () => Promise<T>): Promise<T> {
  const result = last.then(work);
  last = result.catch(() => {}); // bir iş hata verse de sıradakiler devam etsin
  return result;
}
