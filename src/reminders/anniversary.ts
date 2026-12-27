// "Bir yıl önce bugün": hangi gün hangi bildirimin geleceğini hesaplar. Yalnızca tarih hesabı yapar,
// telefona bir şey kurmaz (onu index.ts yapar); böylece bilgisayarda test edilebilir.

const HOUR = 10; // bildirim saati
const MAX_DAYS = 30; // iPhone en fazla 64 bildirim saklar; en yakın 30 günü kur, her açılışta yenile

export type AnniversaryMemory = {
  id: string;
  title: string;
  happened_at: string;
  is_locked: number;
};

export type PlannedReminder = {
  key: string; // "2027-09-17"
  date: Date;
  title: string;
  body: string;
  /** Tek anıysa dokununca o anı açılır; birden çoksa Zaman sekmesi */
  memoryId: string | null;
};

export function planAnniversaries(memories: AnniversaryMemory[], now: Date): PlannedReminder[] {
  const days = new Map<string, { date: Date; items: { memory: AnniversaryMemory; years: number }[] }>();
  for (const memory of memories) {
    const happened = new Date(memory.happened_at);
    const date = nextAnniversary(happened, now);
    const years = date.getFullYear() - happened.getFullYear();
    const key = dayKey(date);
    const day = days.get(key) ?? { date, items: [] };
    day.items.push({ memory, years });
    days.set(key, day);
  }

  return [...days]
    .sort(([, a], [, b]) => a.date.getTime() - b.date.getTime())
    .slice(0, MAX_DAYS)
    .map(([key, { date, items }]) => {
      if (items.length === 1) {
        const [{ memory, years }] = items;
        return {
          key,
          date,
          title: `📍 ${yearsAgo(years)} bugün`,
          // Bildirim kilit ekranında da görünür; kilitli anının başlığını yazma
          body: memory.is_locked === 1 ? 'Kilitli bir anın var.' : memory.title,
          memoryId: memory.id,
        };
      }
      const sameYear = items.every((item) => item.years === items[0].years);
      return {
        key,
        date,
        title: sameYear ? `📍 ${yearsAgo(items[0].years)} bugün` : '📍 Geçmişte bugün',
        body: `Bu güne ait ${items.length} anın var.`,
        memoryId: null,
      };
    });
}

const yearsAgo = (years: number) => (years === 1 ? 'Bir yıl önce' : `${years} yıl önce`);

/** Anının bir sonraki yıl dönümü, saat 10:00. En erken anıdan bir yıl sonra. */
function nextAnniversary(happened: Date, now: Date) {
  let year = Math.max(now.getFullYear(), happened.getFullYear() + 1);
  if (anniversaryIn(year, happened) <= now) year++;
  return anniversaryIn(year, happened);
}

function anniversaryIn(year: number, happened: Date) {
  const month = happened.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate(); // 29 Şubat, artık olmayan yılda 28'ine düşer
  return new Date(year, month, Math.min(happened.getDate(), lastDay), HOUR);
}

function dayKey(date: Date) {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
