# ŞarjTakip

Evde elektrikli araç şarj edenler için şarj süresi, enerji ve maliyet tahmin asistanı (PWA).
React + TypeScript + Vite + Tailwind. Telefona ana ekrandan kurulur, çevrimdışı çalışır.

## Komutlar

```powershell
npm install
npm run dev        # geliştirme
npm test           # hesaplama motoru testleri (Vitest)
npm run lint
npm run build      # üretim derlemesi + service worker
npm run icons      # PWA ikonlarını yeniden üretir
```

## Özellikler (v1.0)

- Takma adla başlama (hesapsız, veriler cihazda), araç garajı (katalogdan veya elle)
- Şarj hesaplama: 6/8/10/13/16 A ve özel akım, 220/230 V, verim, ölçülen kW, AC sınırı
- Özet: bitiş zamanı, süre, kWh, maliyet, %80–95 verim aralığı, akım karşılaştırması, zaman çizelgesi
- Aktif takip: zaman damgasından hesaplanan sayaç, duraklat/devam, akım/hedef değişikliği,
  gerçek doluluk düzeltmesi, erken bitirme, doğrulama
- Geçmiş, analiz (haftalık, aylık fark, kayıplar, 100 km maliyeti), "Sabaha hazır olsun"
- Kişiselleştirilmiş tahmin: 0 kayıt standart, 1–4 ilk kalibrasyon, 5+ kişiselleştirilmiş
- Şarj cihazları, elektrik tarifeleri, koyu/açık tema, bildirim merkezi + yerel bildirim
- JSON/CSV dışa aktarma, tüm verileri silme

## Yayın (GitHub + Vercel)

1. Depoyu GitHub'a gönder, Vercel'de içe aktar (framework: Vite). `vercel.json` hazır.
2. HTTPS gereklidir (PWA ve bildirim için).

## Hesap ve bulut eşitleme (Supabase)

Uygulama yerel öncelikli çalışır; hesap açılırsa veriler tüm cihazlarda eşitlenir
(iPhone Safari/ana ekran PWA'sı ve Android dahil, tek kod tabanı).

1. supabase.com'da proje oluştur. SQL Editor'de sırayla `supabase/migrations/0002_sync_records.sql` çalıştır
   (0001 ilişkisel şema ileride kullanılacak; şimdilik gerekmez).
2. Authentication → URL Configuration: Site URL ve Redirect URL olarak yayın adresini ekle.
3. Geliştirme için e-posta doğrulamasını kapatabilir veya açık bırakabilirsin
   (açıkken kayıt sonrası bağlantı Safari'de açılır; sonra uygulamada giriş yapılır).
4. `.env.example` dosyasını `.env.local` olarak kopyala; `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` doldur.
   Vercel'de aynı değişkenleri Environment Variables'a ekle.

Eşitleme: kayıt bazında en yeni değişiklik kazanır, silmeler yayılır, çevrimdışı değişiklikler
bağlantı gelince gönderilir (`src/lib/sync.ts`, iki cihaz senaryosuyla testli).
Tema cihaza özeldir, eşitlenmez. Bildirim merkezi cihaza özeldir.
Çıkışta yerel kopya silinir. Auth kaydının kendisini silmek sunucu işlevi (Edge Function) ister.
Web Push henüz yok.

## Yayın öncesi kontrol listesi

- ŞarjTakip adı/alan adı marka uygunluğu araştırılmalı
- KVKK aydınlatma metni ve saklama süreleri hukuken gözden geçirilmeli
- Araç kataloğu değerleri üreticiden doğrulanmalı (şu an yaklaşık)
- Gerçek iPhone ve Android'de test; Lighthouse ölçümü
