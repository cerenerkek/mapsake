# Mapsake 📍

**Anıların, haritada.**

Mapsake, yaşadığın anları yerleriyle birlikte saklayan bir mobil uygulama. Bir fotoğraf ve birkaç cümle eklersin, anı haritada bir iğne olur. Zamanla bu harita senin hayatının haritasına dönüşür.

> 🚧 Proje geliştirme aşamasında. Kurulum dosyası (APK), iPhone talimatı ve bilinen eksikler proje sonunda bu dosyaya eklenecek.

## Planlanan özellikler

- Anı ekleme: fotoğraf çek ya da galeriden birden fazla seç; başlık, not, tarih
- Otomatik konum (fotoğrafın EXIF bilgisi ya da telefon), iğneyi sürükleyerek düzeltme
- Harita: kümelenen iğneler, dokununca önizleme
- Zaman çizelgesi, anı detayı, düzenleme ve silme
- İnternetsiz ekleme; bağlantı gelince otomatik bulut yedeği
- Etiket, kişi ve duyguya göre filtre ve arama

## Kullanılan teknolojiler

| Katman | Teknoloji |
|---|---|
| Mobil | React Native, Expo (SDK 58), TypeScript, Expo Router |
| Telefondaki veri | SQLite (`expo-sqlite`) |
| Bulut | Supabase (giriş, veritabanı, dosya deposu) |
| Derleme | EAS Build |

## Geliştirme ortamında çalıştırma

Gerekenler: Node.js (LTS) ve telefonda **Expo Go** uygulaması.

```bash
npm install
npx expo start
```

Bulut özellikleri için: Supabase'de bir proje aç, `supabase/migrations/` içindeki SQL dosyalarını sırayla SQL Editor'da çalıştır, `.env.example` dosyasını `.env.local` adıyla kopyalayıp projenin URL ve publishable key bilgisini yaz. Bu dosya olmadan uygulama yalnızca telefondaki verilerle çalışır.

Terminalde çıkan QR kodu telefonun kamerasıyla (iPhone) ya da Expo Go ile (Android) okut. Telefon ve bilgisayar aynı Wi-Fi ağında olmalı; olmuyorsa `npx expo start --tunnel` kullan.

## Klasör yapısı

```
src/
├─ app/          Ekranlar (Expo Router: her dosya bir ekran)
├─ components/   Tekrar kullanılan arayüz parçaları
├─ db/           Telefondaki SQLite veritabanı
├─ services/     Konum, EXIF, Supabase, yapay zekâ yardımcıları
├─ sync/         Bulut senkron motoru
└─ theme/        Renkler ve yazı boyutları
```
