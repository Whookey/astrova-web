# Astrova Web

`astrova-web`, Astrova'nın Next.js tabanlı web istemcisidir. Flutter mobil uygulamasından bağımsız çalışır ama aynı Supabase projesini, veritabanı tablolarını, auth kullanıcılarını ve storage bucket'larını paylaşır.

Stack: Next.js 16 (App Router) · React 19 · TypeScript (strict) · Supabase (SSR auth, Postgres, Storage, Realtime) · Netlify.

## Site yapısı

Uygulama dört route grubuna ayrılır.

### `app/(public)` — herkese açık, indekslenen içerik

SEO trafiğinin tamamı buradan gelir. Tüm sayfalar statik olarak üretilir (günlük yorumlar saatlik ISR ile yenilenir).

| Rota | Sayfa sayısı | Açıklama |
| --- | --- | --- |
| `/` | 1 | Ana sayfa. Giriş yapmamış ziyaretçi landing içeriğini, giriş yapmış kullanıcı panelini görür. |
| `/horoscope` | 1 | Günlük yorum merkezi |
| `/horoscope/daily/[sign]` | 12 | Burç bazlı günlük yorum (her gün yenilenir) |
| `/compatibility` | 1 | Uyum merkezi + 12×12 matris |
| `/compatibility/[sign]` | 12 | Bir burcun 12 burçla uyum tablosu |
| `/compatibility/[sign]/[other]` | 144 | Detaylı ikili uyum analizi |
| `/guides/[sign]/[period]` | 36 | Haftalık / aylık / yıllık rehber |
| `/zodiac`, `/zodiac/[sign]`, `/zodiac/[sign]/traits`, `/zodiac/[sign]/[topic]` | 61 | Burç rehberleri |
| `/burc-hesaplama` | 1 | Doğum tarihinden güneş burcu hesaplama |
| `/yukselen-burc-hesaplama` | 1 | Doğum tarihi + saati + şehirden yükselen burç hesaplama |
| `/glossary`, `/glossary/[term]` | 5 | Astroloji sözlüğü |
| `/about`, `/contact`, `/privacy`, `/terms`, `/disclaimer`, `/cookie-policy` | 6 | Kurumsal ve hukuki sayfalar |

### `app/(app)` — giriş gerektiren ürün

`/` (panel), `/analiz`, `/gunluk-burcum`, `/odalar`, `/odalar/[burc]`, `/mesajlar`, `/mesajlar/[conversationId]`, `/bildirimler`, `/burclar`, `/p/[postId]`, `/u/[username]`, `/profil/ayarlar`, `/giris`, `/kayit-ol`.

Ana sayfa dışındaki tüm bu sayfalar kendi `robots: { index: false }` metadata'sını tanımlar. **Layout seviyesinde blanket `noindex` eklemeyin** — bu grup `/` rotasını da içerdiği için ana sayfayı da aramadan çıkarır.

### `app/(admin)` — moderasyon paneli

`/admin` ve alt sayfaları. `requireAdminAccess()` ile korunur, `admin_roles` tablosundaki role dayanır ve service-role anahtarıyla RLS'i bypass eder.

### `app/api` — route handler'lar

Tümü `apiSuccess`/`apiFailure` zarfını ve `lib/security/rate-limit.ts` içindeki `enforceRateLimit` fonksiyonunu kullanır.

## İçerik motorları

Public sayfaların metni `lib/content/` altındaki deterministik motorlardan gelir. Aynı girdi her zaman aynı metni üretir; hiçbiri `Math.random()` kullanmaz, aksi halde statik sayfalar her build'de değişirdi.

- `astro-basics.ts` — element, modalite, yönetici gezegen, tarih aralıkları ve seed'li PRNG.
- `compatibility-content.ts` — 144 burç çiftinin tamamı için puan ve analiz metni. `lib/astrology/compatibility.ts` içindeki elle yazılmış eşleşmeler override olarak kullanılır.
- `daily-horoscope-content.ts` — (burç, tarih) seed'iyle günlük yorum üretir. Veritabanında editoryal/AI içerik varsa `getPublicDailyHoroscope` onu bunun üzerine bindirir; böylece sayfa cache boşken bile asla boş render etmez.

`lib/astrology/ascendant.ts` yükselen burcu standart astronomik formüllerle hesaplar ve Türkiye'nin 2016 öncesi yaz saati uygulamasını dikkate alır.

## Ortam değişkenleri

`.env.example` dosyasını `.env.local` olarak kopyalayıp doldurun. Netlify'da aynı değerleri `Site configuration > Environment variables` altına girin — `.env.local` deploy edilmez.

Zorunlu: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`.

Sunucu tarafı (asla `NEXT_PUBLIC_` öneki almaz):

- `SUPABASE_SERVICE_ROLE_KEY` — admin paneli, giriş sırasında kullanıcı adı çözümleme ve analiz yazma için gerekli.
- `OPENAI_API_KEY` — `/api/analiz/sign` üzerinden talep anında analiz üretimi.
- `CRON_SECRET` — `/api/analiz/generate` uç noktasını korur. **Tanımlı değilse bu endpoint her zaman 401 döner ve günlük yorumlar hiç üretilmez.**
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — opsiyonel e-posta doğrulama akışı. Boşsa doğrulama arayüzü hiç görünmez.

## E-posta doğrulama (opsiyonel)

Doğrulama bilinçli olarak **zorunlu değildir**. Kayıt olan kullanıcı anında giriş yapar ve siteyi sınırsız kullanır; ürünün hiçbir yeri `email_confirmed_at` alanına bakmaz. Kullanıcı yalnızca uygulama kabuğunda kapatılabilir bir hatırlatma görür ve isterse `/api/auth/verify-email` üzerinden doğrulama bağlantısı ister.

Bunun çalışması için **Supabase Dashboard → Authentication → Sign In / Providers → Confirm email ayarı KAPALI kalmalıdır.** Açılırsa `signUp` oturum döndürmez ve doğrulama fiilen zorunlu hale gelir.

Ayrıca `NEXT_PUBLIC_SITE_URL` değeri Supabase'in **Redirect URLs** listesine eklenmelidir; doğrulama bağlantısı oraya döner.

## Şifre sıfırlama

`/sifremi-unuttum` → `POST /api/auth/forgot-password` → e-posta → `/auth/confirm` → `/sifre-yenile`.

İki tasarım kararı önemlidir:

**Hesap sızdırmaz.** Uç nokta bilinen adres, bilinmeyen adres ve gönderim hatası için birebir aynı yanıtı döner. Aksi halde endpoint ücretsiz bir hesap keşif aracına dönüşür — `/api/auth/login` de aynı nedenle sertleştirilmiştir.

**Bağlantı `action_link` değil `hashed_token` üzerine kuruludur.** Supabase'in hazır `action_link`'i oturumu URL fragment'ında (`#access_token=...`) döndürür; fragment sunucuya hiç ulaşmadığı için çerez tabanlı SSR oturumu kurulamaz ve kullanıcı çıkış yapmış olarak iner. `app/auth/confirm/route.ts` token'ı `verifyOtp` ile sunucu tarafında bozdurur ve oturumu doğrudan çereze yazar. Aynı rota e-posta doğrulama bağlantısı için de kullanılır.

`next` parametresi `safeInternalPath` ile süzülür; `//evil.com` gibi hedefler açık yönlendirmeye dönüşemez. Token tek kullanımlıktır.

## Günlük yorum üretimi

`POST /api/analiz/generate` uç noktası 12 burcun analizini üretip veritabanına yazar. Harici bir cron ile günde bir kez çağrılmalıdır:

```
POST https://astro-va.com/api/analiz/generate
x-cron-secret: <CRON_SECRET>
```

Bu çalışmasa bile public sayfalar deterministik üretici sayesinde dolu görünür; veritabanı içeriği yalnızca kaliteyi artırır.


## Büyüme motoru (sosyal dağıtım)

Site kendi içeriğinden sosyal medya gönderileri üretip kendi hesaplarına otomatik yayınlar. Amaç, her gün taze içerik üreten sayfalara düzenli trafik akıtmak.

### Akış

1. **Planlayıcı** (`POST /api/social/plan`, günde bir) — `lib/social/planner.ts` o günün programını üretir ve `social_posts` tablosuna yazar. Her gönderinin sabit bir `dedupe_key`'i vardır; aynı gün için tekrar çalıştırmak yeni kayıt oluşturmaz.
2. **İnceleme** — `SOCIAL_AUTO_APPROVE=false` iken gönderiler `draft` olarak bekler ve `/admin/social` ekranından onaylanır. `true` iken doğrudan `approved` olur.
3. **Yayıncı** (`POST /api/social/publish`, 15–30 dakikada bir) — zamanı gelmiş onaylı gönderileri `claim_due_social_posts` ile atomik olarak kilitleyip yayınlar. Üst üste binen cron çağrıları aynı gönderiyi iki kez yayınlayamaz. Başarısız denemeler en fazla 3 kez tekrar edilir.

### Günlük hacim

Instagram 3 · X 4 (3 günlük yorum + 1 uyum) · Telegram 3 · Reddit 1. Bir platformun kimlik bilgileri yoksa o platform için hiç gönderi planlanmaz.

### Görsel ve video

`GET /api/social/card/[sign]` 1080×1920 story kartını `next/og` ile üretir — ek bağımlılık veya görsel işleme kütüphanesi yoktur. Instagram bu URL'yi doğrudan çeker.

`SHOTSTACK_API_KEY` tanımlıysa yayıncı kartı önce dikey MP4'e dönüştürür ve gönderiyi **Reels** olarak paylaşır. Tanımlı değilse ya da render başarısız olursa görsel gönderi olarak yayınlanır — video eksikliği asla gönderiyi düşürmez.

### Reddit hakkında uyarı

Reddit, sahibi olmadığın topluluklara yapılan tanıtım amaçlı otomatik paylaşımları spam sayar; hem hesap hem alan adı yasaklanabilir. `REDDIT_SUBREDDITS` kendi subreddit'ini göstermeli veya günlük burç paylaşımına kuralları açıkça izin veren toplulukları içermelidir. Adaptör bu yüzden çıplak link değil, linki kaynak olarak içeren uzun metin gönderisi paylaşır ve günde tek gönderi planlar.

## Doğum haritası

Sitenin tek gerçek rekabet avantajı burada: `lib/astrology/ephemeris.ts` gezegen konumlarını kendi içinde hesaplar — efemeris dosyası yok, native bağımlılık yok, deploy'a kurulacak bir şey yok.

Kullanılan seriler:

| Gövde | Kaynak | Doğruluk |
| --- | --- | --- |
| Güneş | Meeus, *Astronomical Algorithms* bl. 25 | ~0.01° |
| Ay | Meeus bl. 47, kısaltılmış ELP-2000/82 | ~0.02° |
| Gezegenler | JPL yaklaşık Kepler elemanları (1800–2050) | 0.1° altı |

Bu doğruluk astroloji için fazlasıyla yeterli: haritada önemli olan doğru burç ve derece, ve doğum saati zaten nadiren birkaç dakikadan hassas bilinir — 4 dakikalık sapma yükseleni ~1° kaydırır.

**Doğrulama.** Efemeris bağımsız gerçek dünya olaylarına karşı test edildi: üç tam güneş tutulmasında (2017, 2024, 1999) Güneş-Ay ayrımı 0.07° altında; 2020 Jüpiter-Satürn büyük kavuşumunda 0.05°; Merkür ve Venüs'ün maksimum uzanımları (28.2° / 47.5°) ders kitabı değerlerinde; sekiz gezegenin retrograd sıklıkları beklenen bantlarda.

**Ev sistemi Tam Burç (Whole Sign).** Placidus yerine bilinçli tercih: Tam Burç yapısı gereği kesin doğrudur, hatalı bir Placidus uygulaması ise ev bölmesi olmamasından daha kötü olurdu. MC yine de doğru hesaplanır ve gösterilir.

Hesaplama tamamen tarayıcıda çalışır. Saf aritmetik olduğu için sunucuya gitmesi anlamsız: sonuç anında çıkar, sunucu maliyeti sıfırdır ve kötüye kullanılacak bir uç nokta oluşmaz.

## E-posta listesi

`newsletter_subscribers` tablosu ve `POST /api/subscribe`. Google'ın sıralamasına ya da bir sosyal platformun erişimine bağlı olmayan tek varlık budur: ileride ne satılırsa bu listeye satılır.

Kayıt uç noktası, adres listede olsa da olmasa da aynı yanıtı döner — şifre sıfırlamayla aynı gerekçe. `20260816_newsletter.sql` migration'ı uygulanmazsa uç nokta 503 döner ve log'a hangi migration'ın eksik olduğunu yazar.

## Topluluk tohumlama (community seeding)

Yeni bir topluluğun en büyük sorunu boş akıştır: ilk ziyaretçi hiçbir şey göremezse geri gelmez. `lib/seeding/` bu boşluğu kendi içeriğimizle doldurur.

İki kademeli hesap yapısı vardır ve bu bilinçlidir:

- **Editör hesapları** (`astrova_gunluk`, `astrova_uyum`, `astrova_rehber`) `profiles.is_official = true` taşır ve arayüzde **Resmi** rozetiyle görünür. Küratörlü içerik hiçbir zaman bir üyenin kendi paylaşımı sanılmaz.
- **Persona hesapları** (4 adet) rozetsizdir ve sohbet başlatan kısa paylaşımlar yapar. Sayıları ve hacimleri kasten düşüktür; amaç boş akışı okunur kılmak, sahte bir kalabalık üretmek değil.

Günde 4-6 gönderi + 1 yanıt üretilir. Metinler public sayfaların kullandığı deterministik motorlardan (`lib/content/`) türetilir, yani seed edilen akış o günün `/horoscope` ve `/compatibility` sayfalarıyla tutarlıdır.

İş **saatlik** çalışır, gecelik değil. Her gönderinin bir slotu vardır (08:00, 11:00, 14:00, 17:00, 20:00, 22:00 TR) ve yalnızca saati gelmiş slotlar yazılır. Hepsini 03:00'te basmak tüm gönderilere aynı zaman damgasını verir ve akış apaçık makine dolgusu gibi görünür.

`seed_log` tablosu her eklemeyi idempotent yapar; tekrarlanan veya üst üste binen çalışmalar kopya üretemez.

`COMMUNITY_SEEDING_ENABLED` tam olarak `"true"` değilse hiçbir şey yazılmaz. Yayına almadan önce o günün metnini okumak için:

```
POST /api/seed/community?dryRun=1
x-cron-secret: <CRON_SECRET>
```

Kuru çalıştırma veritabanına hiç dokunmaz, migration uygulanmadan önce de çalışır.

> `is_official` kolonu `supabase/migrations/20260816_community_seeding.sql` ile gelir. Kod migration'dan önce deploy edilirse profil sorgusu kolonu bulamayıp geri düşer (`42703`), akış kırılmaz.

## Zamanlanmış işler

Cron uç noktaları `CRON_SECRET` ile korunur (`x-cron-secret` başlığı). Zamanlama **Netlify Scheduled Functions** ile yapılır — `netlify/functions/` altındaki iki dosya, harici bir cron servisine gerek yok.

| Fonksiyon | Cron (UTC) | Saat (TR) | Tetiklediği uç noktalar |
| --- | --- | --- | --- |
| `daily-jobs.mts` | `0 0 * * *` | 03:00 | `/api/analiz/generate`, `/api/social/plan`, `/api/seo/ping` |
| `publish-social.mts` | `*/15 * * * *` | her 15 dk | `/api/social/publish` |
| `seed-community.mts` | `0 * * * *` | her saat | `/api/seed/community` |

Günlük işler paralel tetiklenir; sosyal planlayıcı metnini `lib/content/` içindeki deterministik üreticilerden aldığı için AI adımının bitmesini beklemesi gerekmez.

Zamanlanmış fonksiyonlar tetikledikleri isteği **8 saniye sonra bırakır**. Çağrılan route kendi fonksiyon çağrısı olarak çalışmaya devam eder ve istemci bağlantıyı kesince iptal edilmez; bu yüzden timeout bir hata değil, "başlatıldı" demektir. Gerçek hata yalnızca 2xx dışı bir yanıttır. Bu, 12 OpenAI çağrısının veya Instagram'ın container → poll → publish akışının zamanlayıcıyı bloke etmesini önler.

Netlify cron ifadeleri **her zaman UTC**'dir ve zamanlanmış fonksiyonlar yalnızca production deploy'da çalışır, deploy preview'larda çalışmaz.

## Gelir

- **AdSense** — `components/ui/ad-slot.tsx`. Yalnızca public içerik sayfalarında, yalnızca çerez onayı verildikten sonra ve yalnızca `NEXT_PUBLIC_ENABLE_ADS=true` iken render edilir. Uygulama içi (giriş yapılmış) yüzeyde reklam yoktur.
- Reklam script'i onay öncesinde hiç yüklenmez; bu KVKK/GDPR açısından gereklidir.

## Veritabanı

Şema, RLS politikaları ve RPC fonksiyonları (`assert_rate_limit`, `search_profiles`, `send_message_secure`, `block_user_secure`, `is_blocked_pair`, `create_direct_conversation` vb.) doğrudan Supabase projesinde tutulur; bu repoda migration dosyası yoktur. Kod, eksik RPC durumlarında zarifçe geri düşecek şekilde yazılmıştır ama **güvenliğin asıl dayanağı Supabase tarafındaki RLS politikalarıdır.**

## Komutlar

```bash
npm run dev        # geliştirme sunucusu
npm run lint       # eslint (--max-warnings=0)
npm run typecheck  # next typegen && tsc --noEmit
npm run build      # production build
```
