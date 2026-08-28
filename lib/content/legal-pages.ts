import {
  natalReportCurrency,
  natalReportPrice,
  sellerAddress,
  sellerEmail,
  sellerLegalName,
  sellerPhone,
  sellerTaxInfo,
  synastryReportEnabled,
  synastryReportPrice,
} from "@/lib/config/env";
import type { PublicLocale } from "./public-content";

export const legalPageSlugs = [
  "about",
  "contact",
  "privacy",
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
const supportEmail = sellerEmail || "iletisim@emoftware.com";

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
    title: "Detaylı Doğum Haritası Raporu",
    describes:
      "ALICI'nın bildirdiği doğum tarihi, saati ve şehri esas alınarak hazırlanan, " +
      "on gezegenin burç, ev ve açı yerleşimlerini içeren kişiye özel yorum raporu.",
    price: priceLabel,
  },
  ...(synastryReportEnabled
    ? [
        {
          title: "İlişki Raporu (Sinastri)",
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
  privacy: {
    title: { tr: "Gizlilik Politikası", en: "Privacy Policy" },
    body: {
      tr: [
        "Astrova, gerekli hizmet işleyişi dışında kişisel verileri paylaşmaz.",
        "Formlar ve hesap işlemleri sırasında toplanan veriler yalnızca hizmet sunumu ve güvenlik amacıyla kullanılır.",
      ],
      en: [
        "Astrova does not share personal data beyond required service operations.",
        "Data collected during account and form interactions is used for service delivery and security.",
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

