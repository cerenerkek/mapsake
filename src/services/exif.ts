// Fotoğrafların EXIF bilgisinden işimize yarayanları okuyan yardımcılar.
// EXIF, fotoğraf dosyasının içine kamera tarafından yazılan bilgilerdir: çekim tarihi, GPS, kamera modeli...

type Exif = Record<string, unknown> | null | undefined;

/**
 * iPhone bazı alanları "{Exif}" ya da "{TIFF}" gibi alt grupların içinde verir, Android ise düz verir.
 * Bu fonksiyon alanı önce en üstte, sonra bu alt gruplarda arar.
 */
function readField(exif: Exif, key: string): unknown {
  if (!exif) return undefined;
  if (exif[key] !== undefined) return exif[key];
  for (const group of ['{Exif}', '{TIFF}']) {
    const nested = exif[group];
    if (nested && typeof nested === 'object' && key in nested) {
      return (nested as Record<string, unknown>)[key];
    }
  }
  return undefined;
}

/**
 * Fotoğrafın çekildiği anı döndürür, yoksa null.
 * EXIF tarihi "2024:07:14 19:32:10" biçimindedir; saat dilimi varsa ayrı bir alanda "+03:00" olarak gelir.
 */
export function exifTakenAt(exif: Exif): Date | null {
  const raw = readField(exif, 'DateTimeOriginal') ?? readField(exif, 'DateTime');
  if (typeof raw !== 'string') return null;

  const match = raw.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match.map(Number);
  // Bazı cihazlar tarihi bilmediğinde "0000:00:00 00:00:00" yazar
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const offset = readField(exif, 'OffsetTimeOriginal') ?? readField(exif, 'OffsetTime');
  let date: Date;
  if (typeof offset === 'string' && /^[+-]\d{2}:\d{2}$/.test(offset)) {
    // Saat dilimi biliniyor: tam doğru an
    const pad = (n: number) => String(n).padStart(2, '0');
    date = new Date(
      `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${offset}`,
    );
  } else {
    // Saat dilimi yok: telefonun kendi saat dilimiyle çekildiğini varsayıyoruz
    date = new Date(year, month - 1, day, hour, minute, second);
  }

  // Bozuk ya da gelecekteki tarihleri kabul etme
  if (Number.isNaN(date.getTime()) || date.getTime() > Date.now() + 60_000) return null;
  return date;
}
