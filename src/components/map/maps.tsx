// Haritanın kapısı. Ekranlar haritayı buradan alır; Metro telefona göre doğru dosyayı seçer
// (iki dosyanın uzantısı aynı, .tsx, kalmalı; yoksa Android'de de bu dosya seçilir):
//   iPhone  → bu dosya: Apple haritası (react-native-maps, anahtar istemez)
//   Android → maps.android.tsx: OpenFreeMap (Google haritası kartlı bir hesap ve anahtar istiyor)
export { default, Marker, Polyline } from 'react-native-maps';
export type { Region } from 'react-native-maps';
