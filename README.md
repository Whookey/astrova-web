# Astrova Web

Astrova tek bir şey satar: **doğum haritası raporu**. Ziyaretçi haritasını sitede
ücretsiz ve eksiksiz hesaplar; ücretli olan hesaplama değil, o haritanın ne
anlattığını yazan kişiye özel rapordur. Rapor PDF olarak e-postayla teslim edilir.

Stack: Next.js 16 (App Router) · React 19 · TypeScript (strict) · Supabase (Postgres) ·
Resend · Shopier · Netlify.

> **Not.** Üyelik, topluluk, mesajlaşma, sosyal medya otomasyonu ve yönetim paneli
> mimarisi kaldırıldı (`refactor: uyelik ve topluluk mimarisini kaldir`). Bu depoda
> kalan tek ürün yüzeyi aşağıda anlatılandır; `lib/` altında o dönemden kalmış,
> hiçbir yerden çağrılmayan dosyalar bulunabilir.

## Site yapısı

Tek route grubu var: `app/(public)`. Hepsi statik üretilir (günlük yorumlar saatlik ISR).

| Rota | Sayfa | Açıklama |
| --- | --- | --- |
| `/` | 1 | Ana sayfa. Hero'nun hemen altında doğum haritası formu; satış, formun sonucunun altında açılır. |
| `/dogum-haritasi` | 1 | "doğum haritası hesaplama" aramasının indiği sayfa. Kendi SSS'i ve "nasıl okunur" bölümü var. |
| `/ornek-rapor` | 1 | Gerçek üretim hattından geçmiş bir raporun tamamı — kısaltmasız. Satışın kanıtı. |
| `/raporumu-bul` | 1 | Raporun ikinci kapısı: sipariş numarası + doğum tarihi. `noindex`. |
| `/siparis-tamam` | 1 | Ödeme dönüşü. Yalnızca Ödeme API'si yolunda kullanılır. `noindex`. |
| `/rapor/[token]` | — | Müşterinin kendi raporu. Route grubunun dışında: başlıksız, altbilgisiz, yazdırılabilir. `noindex`. |
| `/horoscope`, `/horoscope/daily/[sign]` | 13 | Günlük yorumlar |
| `/compatibility` ve altı | 157 | Burç uyumu |
| `/zodiac` ve altı | 61 | Burç rehberleri |
| `/guides/[sign]/[period]` | 36 | Haftalık / aylık / yıllık |
| `/burc-hesaplama`, `/yukselen-burc-hesaplama` | 2 | Hesaplayıcılar |
| `/glossary`, `/glossary/[term]` | 5 | Sözlük |
| Kurumsal ve hukuki | 8 | `/about`, `/contact`, `/privacy`, `/terms`, `/disclaimer`, `/cookie-policy`, `/mesafeli-satis-sozlesmesi`, `/teslimat-ve-iade` |

Ücretsiz sayfaların işi tek: `/dogum-haritasi`'na trafik akıtmak. Bunun iki ayrı yolu var
ve ikisi farklı kişiyi taşır:

- **Bağlam köprüsü** (`components/public/report-cta.tsx`) — okumaya gelmiş, hiçbir şey
  hesaplamamış ziyaretçiye. Arama trafiği alan her sayfada durur.
- **Girdi köprüsü** (`lib/astrology/harita-baglantisi.ts`) — bir hesaplayıcıyı *kullanmış*
  ziyaretçiye. Yükselen burç hesaplayıcısı doğum haritasının ihtiyaç duyduğu üç bilgiyi de
  (tarih, saat, şehir) zaten toplar; sonuç ekranındaki düğme bunları sorgu dizesinde taşır ve
  `NatalChartForm` karşı tarafta okuyup haritayı kendiliğinden çizer. Ziyaretçi hiçbir alanı
  ikinci kez doldurmaz. Güneş burcu hesaplayıcısı yalnızca tarihi taşır; saat ve şehir eksik
  olduğu için orada harita otomatik çizilmez, alanlar dolu gelir. Adres çubuğundan okunan her
  değer biçim denetiminden geçer ve şehir yalnızca listedeki 81 ilden biri olabilir
  (`npm run verify:kopru`).

**Ara katman yalnızca atıf için.** Oturum yenileyen middleware kaldırılmıştı; `proxy.ts` şimdi
tek bir iş yapıyor: kampanya parametresi taşıyan isteklerde ilk/son dokunuş kurabiyesini
yazmak. Parametresiz istek ilk satırda geri döner, yani normal trafikte bir `if`ten ibarettir.

## İçerik motorları

Public sayfaların metni `lib/content/` altındaki deterministik motorlardan gelir. Aynı girdi
her zaman aynı metni üretir; hiçbiri `Math.random()` kullanmaz, aksi halde statik sayfalar
her build'de değişirdi.

- `astro-basics.ts` — element, modalite, yönetici gezegen, seed'li PRNG.
- `compatibility-content.ts` — 144 çiftin tamamı.
- `daily-horoscope-content.ts` — (burç, tarih) seed'i. Veritabanında editoryal içerik varsa
  `getPublicDailyHoroscope` onu üzerine bindirir; sayfa cache boşken bile boş render etmez.
- `sample-report.ts` — `/ornek-rapor` sayfasının metni.

## Doğum haritası

Sitenin tek gerçek rekabet avantajı: `lib/astrology/ephemeris.ts` gezegen konumlarını kendi
içinde hesaplar — efemeris dosyası yok, native bağımlılık yok, deploy'a kurulacak bir şey yok.

| Gövde | Kaynak | Doğruluk |
| --- | --- | --- |
| Güneş | Meeus, *Astronomical Algorithms* bl. 25 | ~0.01° |
| Ay | Meeus bl. 47, kısaltılmış ELP-2000/82 | ~0.02° |
| Gezegenler | JPL yaklaşık Kepler elemanları (1800–2050) | 0.1° altı |

**Doğrulama.** Üç tam güneş tutulmasında (2017, 2024, 1999) Güneş–Ay ayrımı 0.07° altında;
2020 büyük kavuşumunda 0.05°; Merkür ve Venüs'ün maksimum uzanımları ders kitabı değerlerinde.

**Ev sistemi Tam Burç (Whole Sign).** Placidus yerine bilinçli tercih: Tam Burç yapısı gereği
kesin doğrudur, hatalı bir Placidus uygulaması ise ev bölmesi olmamasından kötü olurdu.

Hesaplama tamamen tarayıcıda çalışır: saf aritmetik olduğu için sonuç anında çıkar, sunucu
maliyeti sıfırdır ve kötüye kullanılacak uç oluşmaz. Sunucu, e-postalanan haritayı ve sipariş
satırını doğrulanmış girdiden **yeniden** hesaplar; istemciden gelen sonuca güvenmez.

## Gelir — ücretli rapor, uçtan uca

Satışın üç kapısı var ve hangisinin açılabildiği koda değil Shopier hesabına bağlı. Kod
üçünü de tanır; kurulu olan hangisiyse odur.

**Kullanılan yol: Otomatik Sipariş Bildirimi (OSB).** Tek anahtar istemeyen mekanizma bu.
Ödeme API anahtarı çoğu yeni satıcı panelinde hiç görünmez, webhook token'ı ise yalnızca
uygulama oluşturulurken bir kez gösterilir — OSB'de kullanıcı adı ve şifreyi satıcı kendi
belirlediği için her hesapta açılabilir.

```
/dogum-haritasi              ziyaretçi doğum verisini girer
  → ücretsiz harita           ekranda eksiksiz gösterilir + e-postayla gönderilir
  → NatalReportOffer          e-posta (yoksa) + sözleşme onayı + "Detaylı raporu al"
  → POST /api/natal/order     sipariş 'pending' yazılır, AST-XXXXXX kodu üretilir
  → LinkHandoff               kod ekranda gösterilir, alıcı Shopier'e geçer
  → Shopier ürün sayfası      alıcı öder
  → POST /api/natal/bildirim  imza doğrulanır → 'paid'      (sunucudan sunucuya)
  → POST /api/natal/fulfil    AI raporu yazar → doğrulanır → PDF → e-posta → 'delivered'
```

OSB'nin diğer ikisine üstünlüğü, alıcının tarayıcısına hiç bağlı olmaması: ödemeyi yapıp
sekmeyi kapatan, interneti kopan, siteye hiç dönmeyen müşteri de raporunu alır.

İmza:

```
hash = HMAC-SHA256( res + kullanıcı_adı, şifre )      res = base64( sipariş JSON )
```

Shopier'in PHP örneği bunu onaltılık, Node örnekleri base64 yazar ve belge hangisinin kesin
olduğunu söylemez; dört makul biçim de denenir ve tutan biçim log'a düşer. Güvenliği
zayıflatmaz — her aday aynı şifreyle hesaplanır. *(Gerçek panel testinde gelen biçim:
`hex res+kullanici`.)*

`npm run verify:osb` ucu ayakta sınar: imza formülünü ikinci kez elle üretip gerçek HTTP
isteğiyle gönderir; hem geçerli imzanın kabul edildiğini hem sahtesinin reddedildiğini
kanıtlar.

- **Satış `NATAL_REPORT_CHECKOUT_URL` ile açılır**, teslimat `SHOPIER_OSB_KULLANICI` +
  `SHOPIER_OSB_SIFRE` ile. İkisi de boşsa sipariş alınır ama hiçbir şey onu `paid` yapmaz.
- **Sipariş eşleştirmesi iki kademelidir:** önce sipariş notundaki referans kodu (birebir),
  bulunamazsa alıcının e-postasıyla en yeni `pending` sipariş (tahmin). **Shopier ürün
  sayfasında sipariş notu alanı yok** (28.08.2026), yani düz link yolunda pratikte ikinci
  kademe çalışıyor: teslimat ekranı bu yüzden alıcıya kodu değil, hangi e-posta adresiyle
  ödeme yapması gerektiğini söylüyor. Kod yine üretiliyor ve gösteriliyor — `/raporumu-bul`
  onunla açılıyor ve destekte alıcı onu söylüyor. Ödeme API'si açıldığında kod
  `platform_order_id` olarak gider ve birinci kademe gerçekten devreye girer.
- **`SHOPIER_URUN_ID` boşsa hesaptaki her sipariş rapor doğurur.** Mağazada ikinci bir ürün
  varsa doldurulmalı.
- **Panelin "test bildirimi" düğmesi** uca kadar gelir, `success` alır ve mail atmaz.
- **Tekrar gönderilen bildirim ikinci rapor üretmez.** Sipariş yalnızca `pending` iken claim
  edilir; ikinci bildirim `already` görür ve model çağrısı yapılmaz.

**Diğer iki kapı da duruyor** (`/api/natal/callback`): Ödeme API'si (`api_pay4.php`) ve App
Store webhook'u. Anahtarları girildiği anda çalışırlar; Ödeme API'sinde referans kodu
`platform_order_id` olarak gider ve eşleştirme tahmin olmaktan çıkar. O yolun iki imzası
**birbirinden farklıdır**:

```
giden form : base64( HMAC-SHA256( random_nr + platform_order_id
                                  + total_order_value + currency, secret ) )
gelen POST : base64( HMAC-SHA256( random_nr + platform_order_id, secret ) )
```

Ödeme API'si açıldığında checkout, imzalı alanları Shopier'e POST eden gerçek bir formdur;
bu yüzden CSP'de `form-action` Shopier'i de içerir.

- **Terk edilen sepetler** saatlik taranır (`remind-orders.mts` → `/api/natal/remind`).
  2–72 saat arası `pending` kalan siparişe **bir kez** hatırlatma gider.
- Sipariş satırı ödemeden **önce** yazılır. `paid` olmayan `pending` satırlar terk edilmiş
  sepettir ve bu sayı, "kimse istemiyor" ile "ödeme akışı bozuk" arasındaki farktır.

### Rapor üretimi ve doğrulama

`lib/report/generate.ts` modele **yalnızca yorumu** yazdırır; konumları biz veririz. Dönen
metin `lib/report/verify.ts` ile haritaya karşı mekanik olarak denetlenir: yanlış burç,
yanlış ev, olmayan açı, saat yokken yükselen iddiası, tıbbi/finansal tavsiye ve tarihli
kehanet raporu reddettirir. Reddedilen rapor teslim edilmez.

Süre bütçesi gerçek bir kısıttır: `/api/natal/fulfil` Netlify'de senkron bir fonksiyondur ve
ölçülen kesme noktası ~31 saniyedir (route'taki `maxDuration = 300` bu platformda geçersiz).
Bu yüzden üretim tek denemedir ve `TOTAL_BUDGET_MS` 24 saniyedir; model çağrısının zaman
aşımı da kalan bütçeye kırpılır, çünkü bütçe dolduktan sonra süren bir çağrı fonksiyonla
birlikte öldürülür ve geriye ne rapor ne hata kalır. Başarısız deneme süpürgeye kalır.

### Teslimat emniyet ağları

İki ayrı başarısızlık var ve ikisinin de kendi süpürgesi var:

- **Rapor yazılamadı** (`report_generated_at is null`) → `fulfilOrder` yeniden dener.
- **Rapor yazıldı ama e-posta gitmedi** (`delivered_at is null`) → `redeliverOrder` yalnızca
  gönderimi tekrarlar; model çağrısı yapılmaz. Bu satırlar üretim sorgusuna hiç düşmediği
  için, bu iş olmadan parasını ödemiş bir müşteri sessizce boşlukta kalıyordu.

İkisi de `netlify/functions/deliver-reports.mts` ile **beş dakikada bir** tetiklenir. Aralık
müşterinin bekleme süresidir; `report_attempts` 12'de durur, yani yaklaşık bir saatlik pencere.

### Yasal zorunluluklar

`/mesafeli-satis-sozlesmesi` ve `/teslimat-ve-iade` satışın önkoşuludur; footer'da her
sayfadan erişilir ve satın alma butonu sözleşme onay kutusu işaretlenmeden aktif olmaz.
Satıcı kimliği `SELLER_*` değişkenlerinden gelir — **boş bırakılırsa sözleşme boşlukları
`[EKSİK]` olarak görünür, sessizce atlanmaz.** `SELLER_TAX_INFO` tek isteğe bağlı alandır;
şahsı adına satan birinin vergi kaydı olmaz.

### AdSense

`components/ui/ad-slot.tsx`. Yalnızca public içerik sayfalarında, yalnızca çerez onayından
sonra ve yalnızca `NEXT_PUBLIC_ENABLE_ADS=true` iken render edilir. Slot ID'si boş olan yerde
hiçbir şey basılmaz. Satış hunisindeki sayfalara reklam konmaz.

## Ortam değişkenleri

`.env.example` dosyasını `.env.local` olarak kopyalayıp doldurun. Netlify'da aynı değerleri
`Site configuration > Environment variables` altına girin.

Zorunlu: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`.

Satış ve teslimat için: `NATAL_REPORT_CHECKOUT_URL`, `NATAL_REPORT_PRICE`,
`SHOPIER_OSB_KULLANICI`, `SHOPIER_OSB_SIFRE`, `SHOPIER_URUN_ID`, `SELLER_LEGAL_NAME`,
`SELLER_ADDRESS`, `SELLER_EMAIL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET` ve
model anahtarlarından **en az biri**: `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` /
`GOOGLE_AI_API_KEY`.

> `GEMINI_API_KEY` diye bir değişken **okunmaz**. Google anahtarı `GOOGLE_AI_API_KEY` adıyla
> girilmelidir; yanlış adla girilen anahtar sessizce yok sayılır ve rapor üretimi anahtarsız
> kalır.

Şiddetle önerilen: `ORDER_NOTIFY_EMAIL` (yeni sipariş bildirimi) ve
`NEXT_PUBLIC_GA_MEASUREMENT_ID` (huni ölçümü). İkisi de boşken satış olup olmadığını yalnızca
veritabanına bakarak öğrenirsiniz.

## Zamanlanmış işler

Cron uçları `CRON_SECRET` ile korunur (`x-cron-secret`). Zamanlama **Netlify Scheduled
Functions** ile yapılır; harici cron servisi yoktur.

| Fonksiyon | Cron (UTC) | Tetiklediği uç |
| --- | --- | --- |
| `daily-jobs.mts` | `0 0 * * *` | `/api/seo/ping` |
| `deliver-reports.mts` | `*/5 * * * *` | `/api/natal/fulfil` |
| `remind-orders.mts` | `17 * * * *` | `/api/natal/remind` |

Zamanlanmış fonksiyonlar tetikledikleri isteği **8 saniye sonra bırakır**. Çağrılan route
kendi fonksiyon çağrısı olarak sürer; timeout bir hata değil, "başlatıldı" demektir. Gerçek
hata yalnızca 2xx dışı bir yanıttır. Netlify cron ifadeleri **her zaman UTC**'dir ve
zamanlanmış fonksiyonlar yalnızca production deploy'da çalışır.

## Veritabanı

Şema `supabase/migrations/` altında. Sipariş akışının dayandığı migration'lar:
`20260817_natal_orders.sql`, `20260818_natal_report.sql`,
`20260820_natal_order_reminders.sql`, `20260822_natal_order_buyer.sql`. Kod, eksik kolon
durumunda satırı kolonsuz yazacak şekilde yazılmıştır: bir migration gecikmesi asla bir
satışı düşürmez.

## Komutlar

```bash
npm run dev             # geliştirme sunucusu
npm run lint            # eslint (--max-warnings=0)
npm run typecheck       # next typegen && tsc --noEmit
npm run build           # production build
npm run verify:shopier  # Shopier imza formülleri PHP referansıyla tutuyor mu
npm run verify:osb      # OSB ucunu ayakta sına (geçerli imza kabul, sahte imza ret)
npm run verify:kopru    # hesaplayıcı → doğum haritası köprüsü (alan adları, biçim denetimi)
npm run verify:all      # typecheck + lint + tüm doğrulamalar
```
