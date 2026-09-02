import {
  natalReportCurrency,
  natalReportPrice,
  sellerAddress,
  sellerEmail,
  sellerLegalName,
  sellerPhone,
  supportEmail,
  sellerTaxInfo,
  synastryReportEnabled,
  synastryReportPrice,
} from "@/lib/config/env";
import type { PublicLocale } from "./public-content";
import { URUN } from "./urun";

export const legalPageSlugs = [
  "about",
  "contact",
  "privacy",
  "hesap-sil",
  "cookie-policy",
  "terms",
  "disclaimer",
  "mesafeli-satis-sozlesmesi",
  "teslimat-ve-iade",
] as const;

// Seller identity, as it appears on the sales contract.
//
// Turkish distance-selling rules require the seller to be identifiable before
// money changes hands, so a missing value cannot be silently skipped: it is
// rendered as an explicit gap. A visible gap is a bug someone fixes; a quietly
// omitted address is a contract that does not meet the requirement and looks
// finished.
const MISSING = "[EKSİK — SELLER_* ortam değişkenlerini doldur]";

const seller = {
  name: sellerLegalName || MISSING,
  address: sellerAddress || MISSING,
  email: sellerEmail || MISSING,
};

// A phone number the seller has chosen not to publish is an absence, not a gap.
//
// Printing MISSING here would put "[EKSİK — …]" on the one page buyers read
// before paying, and Google would index it — worse than the omission it
// complains about. The Yönetmelik does ask for a telephone number, so this is a
// deliberate shortfall rather than a solved problem: set SELLER_PHONE and the
// line comes back on the next build. The three fields above stay required.

// Tax registration is the one line that is genuinely optional.
//
// The Yönetmelik asks for the seller's name, address and contact details — a
// person selling under their own name satisfies that with those alone. Vergi
// dairesi and vergi numarası only exist once there is a registered business, so
// printing "[EKSİK]" there would tell an individual seller to fill in something
// they do not have, and printing an empty label would look like an omission.
//
// The line is therefore dropped entirely when unset. Everything above it stays
// required: those are gaps, not absences.
const sellerTaxLine = sellerTaxInfo ? [`Vergi dairesi / numarası: ${sellerTaxInfo}`] : [];

const sellerPhoneSuffix = sellerPhone ? ` — Telefon: ${sellerPhone}` : "";

// Astrova ve GTAViceNews birer Emoftware urunu, o yuzden destek adresi site
// basina degil sirket kutusuna gider. Eski hello@astro-va.com adresi calismiyordu:
// astro-va.com'da MX kaydi yok, oraya yazilan her mail gonderene geri donuyordu.
// Adres artık env.ts'te tanımlı; Reply-To başlığı da aynı yerden besleniyor.

const CURRENCY_LABEL: Record<string, string> = { TRY: "TL", USD: "USD", EUR: "EUR" };
const currencyLabel = CURRENCY_LABEL[natalReportCurrency] ?? natalReportCurrency;
const priceLabel = `${natalReportPrice} ${currencyLabel}`;
const synastryPriceLabel = `${synastryReportPrice} ${currencyLabel}`;

// Sozlesme satista olan urunleri saymak zorunda; olmayani saymamak zorunda.
//
// Iki urun var ama ikincisi bir ortam degiskenine bagli: odeme baglantisi
// tanimli degilken iliski raporu satista degil. Sozlesmede sabit iki urun
// yazmak, satilmayan bir urun icin bedel ve teslimat taahhudu vermek olurdu;
// tek urun yazmak ise satista olan ikinci urunu sozlesmesiz birakirdi.
const soldProducts = [
  {
    title: URUN.natal.ad,
    describes:
      "ALICI'nın bildirdiği doğum tarihi, saati ve şehri esas alınarak hazırlanan, " +
      "on gezegenin burç, ev ve açı yerleşimlerini içeren kişiye özel yorum raporu.",
    price: priceLabel,
  },
  ...(synastryReportEnabled
    ? [
        {
          title: `${URUN.sinastri.ad} (Sinastri)`,
          describes:
            "ALICI'nın bildirdiği iki kişiye ait doğum tarihi, saati ve şehri esas alınarak " +
            "hazırlanan, iki doğum haritası arasındaki açıları ve ev yerleşimlerini " +
            "karşılaştıran kişiye özel yorum raporu.",
          price: synastryPriceLabel,
        },
      ]
    : []),
];

export type LegalSlug = (typeof legalPageSlugs)[number];

type LegalPage = {
  title: Record<PublicLocale, string>;
  body: Record<PublicLocale, string[]>;
};

const legalPages: Record<LegalSlug, LegalPage> = {
  about: {
    title: { tr: "Hakkımızda", en: "About" },
    body: {
      tr: [
        "Astrova, astroloji içeriklerini sade bir dille sunan bir rehber platformudur.",
        "Amacımız kullanıcıların günlük yorum, burç karakterleri ve uyum içeriklerine net şekilde ulaşmasını sağlamaktır.",
      ],
      en: [
        "Astrova is a guide platform that presents astrology content in a clear and practical format.",
        "Our goal is to make daily insights, zodiac traits, and compatibility guides easy to access.",
      ],
    },
  },
  contact: {
    title: { tr: "İletişim", en: "Contact" },
    body: {
      tr: [
        "İçerik, iş birliği veya teknik konular için bizimle e-posta üzerinden iletişime geçebilirsin.",
        `E-posta: ${supportEmail}`,
      ],
      en: [
        "For content, partnership, or technical topics, you can reach us by email.",
        `Email: ${supportEmail}`,
      ],
    },
  },
  // Gizlilik politikasi iki cumleydi ve yalnizca siteyi anlatiyordu.
  //
  // Google Play, hesap acilabilen bir uygulamadan politikayi ayrica istiyor ve
  // metnin uygulamanin topladigi her veri turunu ismen saymasini, Data safety
  // formundaki beyanla birebir ortusmesini sart kosuyor; iki cumlelik bir metin
  // incelemeden donuyor. Asagidaki liste uygulamanin gercekten yazdigi
  // alanlardan cikarildi: profiles tablosu, push_tokens ve iki depolama kovasi
  // (avatars, message-media).
  privacy: {
    title: { tr: "Gizlilik Politikası", en: "Privacy Policy" },
    body: {
      tr: [
        "Son güncelleme: 31 Ağustos 2026",
        `Bu politika hem astro-va.com sitesini hem de Astrova mobil uygulamasını kapsar. Verilerden sorumlu taraf ${seller.name}, iletişim adresi ${seller.email}.`,

        "## Hangi verileri topluyoruz",
        "Hesap bilgileri: e-posta adresin, kullanıcı adın, görünen adın ve doğum tarihin. Doğum tarihini burcunu hesaplamak için istiyoruz. Şifren bize okunabilir hâlde ulaşmaz; kimlik doğrulama sağlayıcımızda şifrelenmiş özet olarak saklanır.",
        "İsteğe bağlı profil bilgileri: profil fotoğrafın ve kendini anlattığın kısa yazı. İkisi de boş bırakılabilir.",
        "Toplulukta bıraktıkların: gönderilerin, yorumların, beğenilerin, takip ettiğin hesaplar, gönderdiğin şikayetler ve engellediğin kişiler. Topluluk gönderileri yalnızca yazıdır; fotoğraf, video veya dosya yüklenemez.",
        "Özel mesajlar: yazdığın mesajların içeriği ve mesajda paylaştığın fotoğraflar. Mesajları okumuyoruz; yalnızca şikayet edilen bir mesaj incelemeye alınabilir.",
        "Bildirim verileri: bildirime izin verirsen cihazının bildirim adresi (push token), işletim sistemi, bildirim tercihlerin ve saat dilimin. İzin vermezsen bunların hiçbiri toplanmaz.",
        "Sitedeki hesaplama araçları: doğum tarihi, saati ve yeri. Bu bilgiler istediğin haritayı hesaplamak için kullanılır.",
        "Satın alma: rapor sipariş edersen e-posta adresin ve sipariş kaydın. Ödeme Shopier üzerinden alınır; kart bilgilerin hiçbir aşamada bize ulaşmaz.",
        "Teknik kayıtlar: isteklerin tarih damgası, IP adresi ve hata kayıtları. Kötüye kullanımı durdurmak ve arıza aramak için tutulur.",

        "## Neleri toplamıyoruz",
        "Konumunu istemiyoruz; uygulamada konum izni yok. Rehberine, arama geçmişine, takvimine veya diğer uygulamalarına erişmiyoruz. Reklam kimliği kullanmıyoruz, reklam göstermiyoruz ve uygulamanın içinde üçüncü taraf bir analiz ya da reklam yazılımı bulunmuyor.",
        "Verilerini satmıyoruz ve reklam amacıyla kimseyle paylaşmıyoruz.",

        "## Neden işliyoruz",
        "Hesabını açmak ve girişini sürdürmek, topluluğu ve mesajlaşmayı çalıştırmak, bildirimlerini göndermek, satın aldığın raporu üretip iletmek, kötüye kullanımı ve sahte hesapları engellemek, yasal yükümlülüklerimizi yerine getirmek için.",
        "Hukuki dayanak; hizmetin işleyişi için gereken veriler bakımından sözleşmenin ifası, güvenlik kayıtları bakımından meşru menfaat, bildirimler bakımından senin açık iznindir. Bildirim iznini cihaz ayarlarından her an geri alabilirsin.",

        "## Kimlerle paylaşıyoruz",
        "Yalnızca hizmeti çalıştıran sağlayıcılarla ve yalnızca gerektiği kadarıyla: Supabase (veritabanı, kimlik doğrulama, dosya depolama), Expo (bildirim iletimi), Netlify (barındırma), Resend (e-posta gönderimi), Shopier (ödeme). Bu sağlayıcıların sunucuları Türkiye dışında bulunabilir; bu durumda verilerin yurt dışına aktarımı söz konusu olur.",
        "Bunun dışında verilerini yalnızca mevzuatın zorunlu kıldığı hâllerde ve yetkili makamların usulüne uygun talebi üzerine paylaşırız.",

        "## Ne kadar süre saklıyoruz",
        "Hesap ve topluluk verilerini hesabın açık kaldığı sürece saklarız. Hesabını sildiğinde profilin, gönderilerin, yorumların, mesajların, yüklediğin fotoğraflar ve bildirim adresin silinir. Sipariş ve fatura kayıtları, vergi mevzuatı gereği hesabın silinmesinden sonra da saklanır. Teknik kayıtlar en fazla 12 ay tutulur.",

        "## Hesabını nasıl silersin",
        "Uygulamada: Profil sekmesi → Ayarlar → Hesabımı sil. İki adımlı bir onay çıkar; onayladıktan sonra silme hemen başlar.",
        "Uygulamayı kaldırdıysan veya giriş yapamıyorsan astro-va.com/hesap-sil adresinden talep gönderebilirsin. Talepler en geç 30 gün içinde sonuçlandırılır.",

        "## Haklarını nasıl kullanırsın",
        "KVKK madde 11 uyarınca hangi verilerinin işlendiğini öğrenme, düzeltilmesini, silinmesini ve işlemenin sınırlandırılmasını isteme hakkın var. Talebini yukarıdaki e-posta adresine ilettiğinde en geç 30 gün içinde yanıtlıyoruz.",

        "## Yaş sınırı",
        "Astrova 18 yaşından küçükler için tasarlanmadı. Kayıt sırasında doğum tarihi isteniyor ve 18 yaşını doldurmamış birinin hesap açmasına izin verilmiyor. Bu yaşın altında bir kullanıcıya ait veri topladığımızı fark edersek hesabı ve verileri sileriz.",

        "## Güvenlik",
        "Bağlantılar HTTPS ile şifreli taşınır, oturum anahtarların cihazında işletim sisteminin güvenli deposunda tutulur ve veritabanında her satır yalnızca sahibinin erişebileceği kurallarla korunur. Hiçbir sistem kusursuz değildir; verilerini etkileyen bir güvenlik olayı yaşanırsa mevzuatın öngördüğü süre içinde bildiririz.",

        "## Değişiklikler",
        "Bu politikayı güncellersek sayfanın başındaki tarihi değiştiririz. Toplanan veri türlerini genişleten bir değişiklikte uygulama içinden ayrıca haber veririz.",
      ],
      en: [
        "Last updated: 31 August 2026",
        `This policy covers both astro-va.com and the Astrova mobile app. The data controller is ${seller.name}; contact: ${seller.email}.`,

        "## What we collect",
        "Account data: your email address, username, display name and date of birth. The birth date is used to determine your zodiac sign. Your password never reaches us in readable form; it is stored as a hash by our authentication provider.",
        "Optional profile data: profile photo and a short bio. Both can be left empty.",
        "Community activity: your posts, comments, likes, follows, reports you file and people you block. Community posts are text only — no photo, video or file uploads.",
        "Direct messages: message content and any photos you send in a conversation. We do not read messages; only a reported message may be reviewed.",
        "Notification data: if you grant permission, your device push token, platform, notification preferences and time zone. None of this is collected if you decline.",
        "Website tools: birth date, time and place, used to calculate the chart you asked for.",
        "Purchases: your email address and order record. Payment is handled by Shopier; card details never reach us.",
        "Technical logs: request timestamps, IP address and error records, kept to stop abuse and diagnose faults.",

        "## What we do not collect",
        "We do not ask for your location — the app requests no location permission. We do not access your contacts, search history, calendar or other apps. We use no advertising identifier, show no ads, and the app contains no third-party analytics or advertising SDK.",
        "We do not sell your data and do not share it for advertising.",

        "## Why we process it",
        "To create and maintain your account, run the community and messaging, deliver your notifications, produce and send reports you purchase, prevent abuse and fake accounts, and meet legal obligations.",
        "The legal basis is performance of the contract for data the service needs to work, legitimate interest for security logs, and your explicit consent for notifications. You can withdraw notification consent at any time in your device settings.",

        "## Who we share it with",
        "Only with the providers that run the service, and only as far as needed: Supabase (database, authentication, file storage), Expo (notification delivery), Netlify (hosting), Resend (email delivery), Shopier (payments). These providers may operate servers outside Türkiye, which means data is transferred abroad.",
        "Beyond this we disclose data only where legislation requires it and upon a properly issued request from a competent authority.",

        "## How long we keep it",
        "Account and community data is kept while your account exists. Deleting your account removes your profile, posts, comments, messages, uploaded photos and push token. Order and invoice records are retained after deletion as tax law requires. Technical logs are kept for at most 12 months.",

        "## How to delete your account",
        "In the app: Profile tab → Settings → Delete my account. A two-step confirmation appears, and deletion starts as soon as you confirm.",
        "If you have uninstalled the app or cannot sign in, you can submit a request at astro-va.com/hesap-sil. Requests are completed within 30 days at the latest.",

        "## Your rights",
        "Under Article 11 of the Turkish Data Protection Law you may learn what data of yours is processed and ask for it to be corrected, deleted or restricted. Write to the address above and we answer within 30 days.",

        "## Age limit",
        "Astrova is not designed for anyone under 18. Sign-up asks for a date of birth and accounts are refused below that age. If we learn that we hold data belonging to a user under 18, we delete the account and the data.",

        "## Security",
        "Traffic is carried over HTTPS, session keys are held in your device's secure storage, and every row in the database is protected by rules that admit only its owner. No system is flawless; if a security incident affects your data we will notify you within the period the law requires.",

        "## Changes",
        "If we update this policy we change the date at the top. For a change that widens the types of data collected, we also announce it inside the app.",
      ],
    },
  },
  // Hesap silme talebi.
  //
  // Uygulamada zaten bir dugme var (Profil -> Ayarlar -> Hesabimi sil). Bu sayfa
  // uygulamayi silmis ya da giris yapamayan biri icin: Play, magazada duran her
  // hesapli uygulamadan uygulamanin disinda da ulasilabilen bir silme yolu
  // istiyor ve bu adresi Data safety formuna yaziyoruz.
  "hesap-sil": {
    title: { tr: "Hesap Silme", en: "Delete Your Account" },
    body: {
      tr: [
        "Astrova hesabını ve hesabına bağlı verileri silebilirsin. İki yol var.",

        "## Uygulamadan (en hızlısı)",
        "Astrova uygulamasında Profil sekmesini aç, sağ üstteki ayarlara gir ve en alttaki Hesabımı sil satırına dokun. İki adımlı bir onay çıkar; onayladığında silme hemen başlar ve oturumun kapanır.",

        "## Uygulamaya giremiyorsan",
        `Uygulamayı kaldırdıysan veya şifreni hatırlamıyorsan ${supportEmail} adresine "Hesap silme talebi" konulu bir e-posta gönder. E-postayı hesabında kayıtlı adresten göndermen gerekiyor: talebin gerçekten hesap sahibinden geldiğini başka türlü doğrulayamıyoruz.`,
        "Talebini en geç 30 gün içinde sonuçlandırıp aynı adrese bilgi veriyoruz.",

        "## Neler siliniyor",
        "Profilin, kullanıcı adın, doğum tarihin ve profil fotoğrafın. Gönderilerin, yorumların, beğenilerin ve takip bağlantıların. Özel mesajların ve mesajlarda paylaştığın fotoğraflar. Bildirim adresin ve bildirim tercihlerin.",

        "## Neler kalıyor",
        "Rapor satın aldıysan sipariş ve fatura kaydın kalır; vergi mevzuatı bu kayıtların belirli bir süre saklanmasını zorunlu tutuyor. Bu kayıtta adın ve e-posta adresin bulunur, hesabının geri kalanıyla bağlantısı kurulmaz.",
        "Şikayet edilmiş bir içerik varsa incelemenin sonuçlanmasına kadar tutulabilir. Teknik kayıtlar (IP, hata kaydı) en fazla 12 ay içinde kendiliğinden düşer.",

        "## Silme geri alınamaz",
        "Silinen hesap geri getirilemez ve aynı kullanıcı adı bir başkası tarafından alınabilir. Yeniden Astrova kullanmak istersen yeni bir hesap açman gerekir.",
      ],
      en: [
        "You can delete your Astrova account and the data attached to it. There are two ways.",

        "## From the app (fastest)",
        "Open the Profile tab in the Astrova app, go to settings at the top right, and tap Delete my account at the bottom. A two-step confirmation appears; once you confirm, deletion starts immediately and you are signed out.",

        "## If you cannot sign in",
        `If you have uninstalled the app or forgotten your password, email ${supportEmail} with the subject "Account deletion request". Please send it from the address registered on the account — otherwise we cannot verify that the request comes from the account holder.`,
        "We complete requests within 30 days at the latest and reply to the same address.",

        "## What is deleted",
        "Your profile, username, date of birth and profile photo. Your posts, comments, likes and follow connections. Your direct messages and any photos shared in them. Your push token and notification preferences.",

        "## What is kept",
        "If you bought a report, the order and invoice record remains; tax law requires these to be kept for a set period. That record holds your name and email address and is not linked to the rest of your account.",
        "Reported content may be held until the review concludes. Technical logs (IP, error records) expire on their own within 12 months at most.",

        "## Deletion is permanent",
        "A deleted account cannot be restored, and the username may be taken by someone else. To use Astrova again you would need to create a new account.",
      ],
    },
  },
  "cookie-policy": {
    title: { tr: "Çerez Politikası", en: "Cookie Policy" },
    body: {
      tr: [
        "Sitede temel işlevler, performans ve analiz amacıyla çerezler kullanılabilir.",
        "Tarayıcı ayarlarından çerez tercihlerini yönetebilirsin.",
      ],
      en: [
        "Cookies may be used for core functionality, performance, and analytics.",
        "You can manage cookie preferences through your browser settings.",
      ],
    },
  },
  terms: {
    title: { tr: "Kullanım Koşulları", en: "Terms" },
    body: {
      tr: [
        "Platformu kullanarak içeriklerin bilgilendirme amaçlı olduğunu kabul etmiş olursun.",
        "Kullanıcılar kendi paylaşımlarından ve hesap güvenliğinden sorumludur.",
      ],
      en: [
        "By using the platform, you acknowledge that content is provided for informational purposes.",
        "Users are responsible for their own posts and account security.",
      ],
    },
  },
  disclaimer: {
    title: { tr: "Sorumluluk Reddi", en: "Disclaimer" },
    body: {
      tr: [
        "Astrova içerikleri kişisel, hukuki, tıbbi veya finansal profesyonel danışmanlık yerine geçmez.",
        "Önemli kararlarını verirken ilgili uzmanlardan destek almanı öneririz.",
      ],
      en: [
        "Astrova content does not replace legal, medical, personal, or financial professional advice.",
        "For major decisions, consult qualified professionals.",
      ],
    },
  },
  "mesafeli-satis-sozlesmesi": {
    title: { tr: "Mesafeli Satış Sözleşmesi", en: "Distance Sales Agreement" },
    body: {
      tr: [
        "İşbu sözleşme, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği uyarınca, aşağıda bilgileri yer alan taraflar arasında elektronik ortamda kurulmuştur.",

        "## 1. Taraflar",
        `SATICI: ${seller.name}`,
        `Adres: ${seller.address}`,
        `E-posta: ${seller.email}${sellerPhoneSuffix}`,
        ...sellerTaxLine,
        "ALICI: Sipariş sırasında bildirdiği e-posta adresi ve doğum bilgileriyle tanımlanan gerçek kişi.",

        "## 2. Sözleşmenin Konusu",
        "İşbu sözleşmenin konusu, ALICI'nın astro-va.com üzerinden elektronik ortamda sipariş verdiği, aşağıda nitelikleri ve satış bedeli belirtilen dijital ürünün satışı ve teslimi ile ilgili tarafların hak ve yükümlülüklerinin belirlenmesidir.",

        "## 3. Ürün ve Bedel",
        "İşbu sözleşme, ALICI'nın sipariş ettiği aşağıdaki ürünlerden yalnızca satın aldığı ürün bakımından hüküm ifade eder.",
        ...soldProducts.map(
          (product) => `Ürün: ${product.title} — ${product.describes} Satış bedeli: ${product.price} (KDV dahil).`,
        ),
        "Ürün niteliği: Elektronik ortamda teslim edilen gayrimaddi ürün (PDF dosyası). Fiziksel kargo veya teslimat yoktur.",
        "Ödeme tek seferliktir; abonelik veya tekrar eden tahsilat içermez.",
        "Ödeme şekli: Ödeme, anlaşmalı ödeme kuruluşu Shopier altyapısı üzerinden kredi kartı veya banka kartı ile yapılır. SATICI hiçbir aşamada ALICI'nın kart bilgilerine erişmez ve bu bilgileri saklamaz.",

        "## 4. Teslimat",
        "Ürün, ödemenin onaylanmasının ardından ALICI'nın sipariş sırasında bildirdiği e-posta adresine PDF dosyası olarak gönderilir.",
        "Teslimat süresi azami 24 saattir. Uygulamada rapor, ödeme onayından sonra genellikle birkaç dakika içinde hazırlanır ve gönderilir.",
        "Teslimat için ALICI'nın geçerli bir e-posta adresi bildirmesi zorunludur. Hatalı, eksik veya erişilemez bir adres bildirilmesi hâlinde teslimatın gerçekleşmemesinden SATICI sorumlu tutulamaz; doğru adres bildirildiğinde teslimat ücretsiz olarak tekrarlanır.",

        "## 5. Cayma Hakkı ve İstisnası",
        "Mesafeli Sözleşmeler Yönetmeliği'nin 15. maddesinin birinci fıkrasının (ğ) bendi uyarınca, elektronik ortamda anında ifa edilen hizmetler ile tüketiciye anında teslim edilen gayrimaddi mallara ilişkin sözleşmelerde cayma hakkı kullanılamaz.",
        "Sözleşme konusu ürün bu kapsamda bir gayrimaddi maldır. Bu nedenle rapor hazırlanıp ALICI'ya e-posta ile teslim edildikten sonra cayma hakkı bulunmamaktadır. ALICI, siparişi onaylayarak bu durumu bildiğini ve kabul ettiğini beyan eder.",
        "Ödeme yapılmış ancak rapor henüz hazırlanıp gönderilmemişse ALICI siparişini iptal edebilir ve ödediği bedelin tamamı iade edilir.",

        "## 6. İade ve Ayıplı İfa",
        "Teslim edilen raporun bildirilen doğum bilgileriyle uyuşmaması, dosyanın açılamaması veya raporun eksik teslim edilmesi hâllerinde ALICI, teslimattan itibaren 14 gün içinde SATICI'ya başvurabilir.",
        "Bu hâllerde SATICI, öncelikle ürünü ücretsiz olarak yeniden hazırlar ve gönderir. Sorunun giderilememesi durumunda ödenen bedelin tamamı iade edilir. İade, ödemenin yapıldığı karta, ödeme kuruluşunun süreçleri çerçevesinde gerçekleştirilir.",
        "Astrolojik yorumun içeriğine, üslubuna veya ALICI'nın beklentisiyle örtüşmemesine dayanan talepler ayıplı ifa kapsamında değerlendirilmez. Astroloji içerikleri bilgilendirme ve eğlence amaçlıdır; profesyonel danışmanlık yerine geçmez.",

        "## 7. Kişisel Verilerin Korunması",
        "ALICI'nın bildirdiği e-posta adresi ve doğum bilgileri, yalnızca siparişin yerine getirilmesi ve raporun hazırlanması amacıyla işlenir. Bu veriler üçüncü kişilerle pazarlama amacıyla paylaşılmaz.",
        "Ayrıntılı bilgi için Gizlilik Politikası sayfasına bakılabilir. ALICI, 6698 sayılı Kanun kapsamındaki haklarını yukarıdaki e-posta adresine başvurarak kullanabilir.",

        "## 8. Uyuşmazlıkların Çözümü",
        "İşbu sözleşmeden doğan uyuşmazlıklarda, Ticaret Bakanlığı'nca her yıl belirlenen parasal sınırlar dâhilinde ALICI'nın yerleşim yerindeki Tüketici Hakem Heyetleri, bu sınırların üzerindeki uyuşmazlıklarda ise Tüketici Mahkemeleri yetkilidir.",

        "## 9. Yürürlük",
        "ALICI, ödeme adımını onaylamakla işbu sözleşmenin tüm koşullarını okuduğunu, anladığını ve kabul ettiğini beyan eder. Sözleşme, siparişin onaylanması ile yürürlüğe girer.",
      ],
      en: [
        "This distance sales agreement is concluded electronically under Turkish Law No. 6502 on Consumer Protection and the Distance Contracts Regulation.",
        "The products sold are personalised astrology reports — a natal chart report and, where offered, a relationship (synastry) report — each delivered as a PDF file by email. There is no physical shipment.",
        "As an intangible good delivered instantly in electronic form, the report is exempt from the statutory right of withdrawal once it has been delivered.",
        "If the delivered report does not match the birth details provided, or cannot be opened, it is regenerated free of charge or fully refunded.",
        "The Turkish text of this agreement is the binding version.",
      ],
    },
  },
  "teslimat-ve-iade": {
    title: { tr: "Teslimat ve İade Koşulları", en: "Delivery and Refund Policy" },
    body: {
      tr: [
        "Astrova üzerinden satılan tüm ürünler dijitaldir. Fiziksel kargo, teslimat ücreti veya teslim süresi beklentisi yoktur.",

        "## Teslimat nasıl yapılır?",
        `${soldProducts.map((product) => product.title).join(" ve ")}, ödemen onaylandıktan sonra sipariş sırasında bildirdiğin e-posta adresine PDF dosyası olarak gönderilir.`,
        "Azami teslim süresi 24 saattir. Pratikte rapor, ödeme onayının ardından genellikle birkaç dakika içinde hazırlanıp gönderilir; süreç otomatiktir ve gece gündüz çalışır.",
        "Rapor sana ulaşmadıysa önce spam ve tanıtım klasörlerini kontrol et. Orada da yoksa bize yaz — siparişini bulup ücretsiz olarak yeniden göndeririz.",

        "## Teslimat ücreti var mı?",
        "Hayır. Ürün elektronik ortamda teslim edildiği için hiçbir teslimat, kargo veya işlem ücreti alınmaz. Ödediğin tutar sayfada gösterilen fiyatın tamamıdır.",

        "## İade koşulları",
        "Dijital ürünlerde, ürün teslim edildikten sonra Mesafeli Sözleşmeler Yönetmeliği madde 15/1-(ğ) uyarınca cayma hakkı bulunmaz. Bu, elektronik ortamda anında teslim edilen tüm gayrimaddi ürünler için geçerli olan yasal bir istisnadır.",
        "Buna karşılık aşağıdaki durumlarda ücret iadesi veya ücretsiz yeniden teslim yapılır:",
        "• Ödeme alınmış ancak rapor henüz gönderilmemişse ve siparişini iptal etmek istiyorsan: bedelin tamamı iade edilir.",
        "• Rapor, bildirdiğin doğum tarihi, saati veya şehriyle uyuşmuyorsa: rapor ücretsiz olarak yeniden hazırlanır.",
        "• PDF dosyası açılmıyor veya eksik teslim edildiyse: dosya ücretsiz olarak yeniden gönderilir.",
        "• Sorun bu yollarla giderilemezse: ödediğin bedelin tamamı iade edilir.",

        "## İade nasıl talep edilir?",
        `Talebini, sipariş sırasında kullandığın e-posta adresinden ${seller.email} adresine iletmen yeterlidir. Elinde varsa sipariş referans kodunu (AST- ile başlar) da eklersen süreç hızlanır.`,
        "Başvurular en geç 14 gün içinde sonuçlandırılır. Onaylanan iadeler, ödemenin yapıldığı karta ödeme kuruluşunun süreçleri çerçevesinde aktarılır; kartına yansıma süresi bankana bağlı olarak birkaç iş günü sürebilir.",

        "## Kapsam dışı talepler",
        "Astrolojik yorumun içeriğinden, üslubundan veya kişisel beklentiyle örtüşmemesinden kaynaklanan talepler iade kapsamında değerlendirilmez. Raporun neleri içerdiği satın alma öncesinde ürün sayfasında madde madde belirtilir; içerik satın almadan önce bilinerek tercih edilmiş sayılır.",
        "Astroloji içerikleri bilgilendirme ve eğlence amaçlıdır; hukuki, tıbbi, finansal veya psikolojik profesyonel danışmanlık yerine geçmez.",
      ],
      en: [
        "All products sold through Astrova are digital. There is no physical shipment and no delivery fee.",
        "Each report is emailed as a PDF once payment is confirmed, within 24 hours at the latest and usually within minutes.",
        "Because the product is an intangible good delivered instantly, the statutory right of withdrawal does not apply once it has been delivered.",
        "A full refund is given if payment was taken but the report was not yet sent. A free regeneration is given if the report does not match the birth details supplied or the file cannot be opened.",
        "Refund requests are answered within 14 days. The Turkish text of this policy is the binding version.",
      ],
    },
  },
};

export function getLegalPage(slug: LegalSlug) {
  return legalPages[slug];
}

