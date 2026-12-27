# Mapsake 📍

**Anıların, haritada.**

Mapsake, yaşadığın anları yerleriyle birlikte saklayan bir mobil uygulama. Bir fotoğraf ve birkaç cümle eklersin, anı haritada bir iğne olur. Zamanla bu harita senin hayatının haritasına dönüşür.

## Ne yapar?

- **Anı ekleme:** fotoğraf çek ya da galeriden birden fazla seç; başlık, not, tarih, duygu, etiket ve kişi ekle.
- **Otomatik konum:** yer, fotoğrafın içindeki konumdan ya da telefondan bulunur. İğneyi sürükleyerek ya da yer arayarak düzeltebilirsin.
- **Harita:** fotoğraflı iğneler, yakın olanlar kümelenir, dokununca önizleme açılır.
- **Zaman çizelgesi:** anılar aylara göre sıralanır; anı detayı, düzenleme ve silme.
- **Arama ve filtre:** başlık, not, yer, kişi ya da ay yaz; etiket, kişi ve duyguya göre süz.
- **İnternetsiz çalışma:** anılar önce telefona kaydedilir, bağlantı gelince buluta yedeklenir. Yeni telefonda giriş yapınca geri gelir.
- **Kilitli anılar:** yüz, parmak izi ya da telefon şifresiyle açılır.
- **Hatırlatmalar:** "Bir yıl önce bugün" ve "Burada bir anın var" bildirimleri.
- **Seyahat albümleri:** bir gezinin anıları haritada numaralı bir rotayla görünür.
- **Paylaşım kartı:** fotoğraf, harita ve başlıktan oluşan tek bir görsel.

Kamera, galeri, konum ya da bildirim izni verilmezse uygulama çalışmaya devam eder; yalnızca o izne bağlı kısım kapalı kalır.

## Kurulum

### Android (APK)

1. Telefonda [son sürüm sayfasını](https://github.com/cerenerkek/mapsake/releases/latest) aç ve `.apk` dosyasını indir.
2. Dosyaya dokun. Telefon sorarsa tarayıcıya "bilinmeyen uygulama yükleme" izni ver.
3. Uygulamayı aç ve hesap oluştur. İlk giriş için internet gerekir.

### iPhone (Expo Go)

iPhone'a doğrudan kurulan bir sürüm, yılda 99 USD'lik Apple geliştirici hesabı gerektirir. Bu projede o hesap yok; uygulama ücretsiz **Expo Go** ile, bir bilgisayar üzerinden açılır.

1. iPhone'a App Store'dan **Expo Go**'yu kur.
2. Bilgisayarda [Node.js](https://nodejs.org) (LTS) kuruluyken:

   ```bash
   git clone https://github.com/cerenerkek/mapsake.git
   cd mapsake
   npm install
   npx expo start
   ```

3. Terminaldeki QR kodu iPhone'un kamerasıyla okut. Telefon ve bilgisayar aynı Wi-Fi'da olmalı; olmuyorsa `npx expo start --tunnel` kullan.

Kullanım boyunca bilgisayarın açık kalması gerekir.

### Bulut ayarı (kaynak koddan çalıştıranlar için)

Bu ayar olmadan uygulama yalnızca telefondaki verilerle çalışır, giriş ekranı çıkmaz.

1. [Supabase](https://supabase.com)'de ücretsiz bir proje aç.
2. `supabase/migrations/` içindeki SQL dosyalarını sırayla SQL Editor'da çalıştır.
3. `.env.example` dosyasını `.env.local` adıyla kopyala; projenin URL'sini ve **publishable** anahtarını yaz. Secret anahtar buraya asla yazılmaz.

## Bilinen eksikler

**iPhone**
- Bilgisayarsız çalışmaz (yukarıdaki Expo Go açıklaması).
- Expo Go'da kilitli anılar Face ID yerine telefon şifresiyle açılır.

**Android**
- Harita ücretsiz OpenFreeMap servisinden gelir. İlk açılışta internet ister, servis için kesintisiz çalışma garantisi yoktur.
- Konum izni verilmezse yer adı bulunmaz ve yer araması çalışmaz; konum yine haritaya dokunarak seçilebilir.
- APK bilgisayardaki sanal telefonda (emülatör) denendi, farklı marka telefonlarda test edilmedi.

**Genel**
- Buluta yükleme yalnızca uygulama ekrandayken yapılır.
- "Yakındaki anılar" hatırlatması yalnızca uygulama açıkken çalışır.
- Yıl dönümü bildirimlerinin en yakın 30 günü kurulur; uygulama her açıldığında yenilenir.
- Albüm rotası noktaları düz çizgiyle birleştirir, yolu izlemez. Uzaklık kuş uçuşudur.
- Kilitli anının içeriği gizlenir ama iğnesinin yeri haritada görünür. Buluttaki kopyası ayrıca şifrelenmez.
- Şifre sıfırlama yok, kullanıcı adı sonradan değiştirilemez.

**Bu sürümde olmayanlar:** birden çok kişinin ortak haritası ve yapay zekâ önerileri. Sonraki adım olarak planlanıyor.

## Kullanılan teknolojiler

| Katman | Teknoloji |
|---|---|
| Mobil | React Native, Expo (SDK 58), TypeScript, Expo Router |
| Harita | iPhone: Apple Haritalar · Android: MapLibre ve OpenFreeMap |
| Telefondaki veri | SQLite (`expo-sqlite`) |
| Bulut | Supabase (giriş, veritabanı, dosya deposu) |
| Derleme | EAS Build |

Her kullanıcı yalnızca kendi kayıtlarına ve fotoğraflarına erişebilir; bu kural veritabanının içinde tanımlıdır (Row Level Security).

Android harita verisi: © [OpenMapTiles](https://openmaptiles.org) © [OpenStreetMap](https://www.openstreetmap.org/copyright) katkıcıları.

## Klasör yapısı

```
src/
├─ app/          Ekranlar (Expo Router: her dosya bir ekran)
├─ components/   Tekrar kullanılan arayüz parçaları
├─ db/           Telefondaki SQLite veritabanı
├─ reminders/    Yıl dönümü ve yakınlık hatırlatmaları
├─ services/     Konum, EXIF, fotoğraflar, Supabase, kilit
├─ sync/         Bulut senkron motoru
└─ theme/        Renkler ve yazı boyutları
supabase/        Bulut veritabanının SQL dosyaları
```
