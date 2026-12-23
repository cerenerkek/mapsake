// Mapsake tasarım değerleri. Renkleri ve ölçüleri ekranlara tek tek yazmak yerine buradan okuyoruz.
// Bir rengi değiştirmek istersen yalnızca bu dosyayı değiştirmen yeterli.

export const colors = {
  background: '#FBF7F0', // krem, kâğıt hissi veren ekran zemini
  surface: '#FFFFFF', // kartlar ve sekme çubuğu
  text: '#2B2420', // koyu kahve, ana yazılar
  textMuted: '#7A6E66', // ikincil yazılar, seçili olmayan sekmeler
  primary: '#E86A50', // mercan, vurgu rengi
  primarySoft: '#FBE3DC', // mercanın açık tonu, simge arka planları
  border: '#EADFD3', // ince ayırıcı çizgiler
} as const;

// Boşluklar: 4'ün katları. Kenar boşluklarında ve öğeler arasında kullanılır.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

// Köşe yuvarlaklıkları
export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  full: 999,
} as const;

// Yazı boyutları
export const fontSize = {
  caption: 13,
  body: 16,
  title: 18,
  display: 20,
} as const;
