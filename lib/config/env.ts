export const publicSupabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";

export const publicSupabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const publicSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "http://localhost:3000";

export const publicAppDownloadUrl =
  process.env.NEXT_PUBLIC_APP_DOWNLOAD_URL?.trim() ?? "";

export const publicDefaultLocale =
  (process.env.NEXT_PUBLIC_DEFAULT_LOCALE?.trim().toLowerCase() as "tr" | "en" | "") || "tr";

export const publicGaMeasurementId =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";

export const publicClarityProjectId =
  process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim() ?? "";

export const publicGoogleSiteVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ?? "";

export const publicBingSiteVerification =
  process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim() ?? "";

export const publicEnableAds =
  process.env.NEXT_PUBLIC_ENABLE_ADS?.trim().toLowerCase() === "true";

export const publicAdsenseClientId =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() ?? "";

export const publicAdsTxt =
  process.env.NEXT_PUBLIC_ADS_TXT?.trim() ?? "";

// AdSense unit ids, per placement.
//
// These are not interchangeable and they are not optional decoration: a slot id
// that does not exist in the AdSense account never fills, so a hardcoded
// placeholder is indistinguishable from broken ads. Empty means "no unit yet",
// and AdSlot renders nothing rather than an empty reserved box.
export const publicAdSlotArticle =
  process.env.NEXT_PUBLIC_AD_SLOT_ARTICLE?.trim() ?? "";

export const publicAdSlotFooter =
  process.env.NEXT_PUBLIC_AD_SLOT_FOOTER?.trim() ?? "";

export const publicEnableAffiliate =
  process.env.NEXT_PUBLIC_ENABLE_AFFILIATE?.trim().toLowerCase() === "true";

export const publicAffiliateLinks = [
  process.env.NEXT_PUBLIC_AFFILIATE_LINK_1?.trim() ?? "",
  process.env.NEXT_PUBLIC_AFFILIATE_LINK_2?.trim() ?? "",
].filter((item) => item.length > 0);

export const newsletterWebhookUrl =
  process.env.NEWSLETTER_WEBHOOK_URL?.trim() ?? "";

export const newsletterApiKey =
  process.env.NEWSLETTER_API_KEY?.trim() ?? "";

export const sentryDsn =
  process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() ?? "";

export const publicEnvAvailable =
  publicSupabaseUrl.length > 0 && publicSupabaseAnonKey.length > 0;

export const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

export const cronSecret =
  process.env.CRON_SECRET?.trim() ?? "";

export const openaiApiKey =
  process.env.OPENAI_API_KEY?.trim() ?? "";

// Any one of these is enough to write reports. Holding two is redundancy, not
// configuration: if a card expires or a vendor has an outage, the other answers.
export const anthropicApiKey =
  process.env.ANTHROPIC_API_KEY?.trim() ?? "";

export const googleAiApiKey =
  process.env.GOOGLE_AI_API_KEY?.trim() ?? "";

// Optional: which one to reach for first when several are present.
export const preferredAiProvider = (() => {
  const raw = process.env.AI_PROVIDER?.trim().toLowerCase() ?? "";
  return raw === "anthropic" || raw === "openai" || raw === "google" ? raw : null;
})();

export const resendApiKey =
  process.env.RESEND_API_KEY?.trim() ?? "";

// Must be an address on a domain verified in Resend. The resend.dev sandbox
// sender only delivers to the Resend account owner's own address, so it is
// fine for testing and must be replaced before real sign-ups.
export const resendFromEmail =
  process.env.RESEND_FROM_EMAIL?.trim() || "Astrova <onboarding@resend.dev>";

export const emailVerificationEnabled = resendApiKey.length > 0;

// ---------------------------------------------------------------------------
// Paid natal report
//
// Deliberately provider-agnostic: we never see a card number. The visitor
// leaves for a hosted checkout, which is the only model available to a seller
// without a registered company. Swapping providers is a URL change.
//
// Bugünkü sağlayıcı iyzico'nun "Link ile Ödeme" ürünü ve seçiminin bir bedeli
// var, o yüzden burada yazılı: link yönteminde API ve güvenlik anahtarı
// verilmiyor (iyzico'nun kendi ifadesiyle "Link Yöntemi'nde API, güvenlik
// anahtarları bulunmaması sebebiyle internet sitesine entegre
// edilememektedir"). Anahtar olmayınca üç şey birden olmuyor:
//
//   · sipariş numaramızı ödemeye iliştirmek,
//   · ödendi bildirimini sunucudan sunucuya almak (webhook imzası aynı
//     güvenlik anahtarıyla üretiliyor),
//   · alıcıyı ödeme sonrası kendi sayfamıza geri döndürmek.
//
// Yani ödeme onayı bu kurulumda kendiliğinden gelmiyor; satıcı iyzico'nun
// kendi satış bildirimini görüp onaylıyor. Aşağıdaki `elleOnay*` bayrakları
// bunun sonucu, tercihi değil: anahtar çifti veren bir sağlayıcıya (Sanal POS)
// geçildiği gün ikisi de kendiliğinden kapanıyor.
//
// With no URL set the product is not on sale: the page shows a waiting-list
// card instead of a button that goes nowhere.
// ---------------------------------------------------------------------------

// Sağlayıcının adı bir ayar değil, metin — ve tarayıcıdaki bileşenler de
// okuyor. Bu yüzden lib/content/urun.ts içinde duruyor; burada yalnızca
// sunucu tarafındaki çağrı yerleri için yeniden dışa aktarılıyor.
export { ODEME_SAGLAYICI as odemeSaglayici } from "@/lib/content/urun";
import { SAGLAYICI_BILDIRIM_GONDERIYOR } from "@/lib/content/urun";

export const natalReportCheckoutUrl =
  process.env.NATAL_REPORT_CHECKOUT_URL?.trim() ?? "";

// The price has to be two things at once and they are not the same string.
//
// Stored on the order row it must be a number, and `Number("249,99")` is NaN —
// which `|| null` would quietly turn into an order with no amount, so every
// sale would look free in the admin panel. Shown to a Turkish buyer it must
// read "249,99", because "249.99" is a different number to that reader.
//
// So the environment holds whichever the seller typed — comma or dot, matching
// the provider's product page — and it is parsed once here, then formatted back
// for display. Getting this wrong is silent in both directions, which is why it
// is not left to each call site.
const rawNatalReportPrice = process.env.NATAL_REPORT_PRICE?.trim() || "249";

/** Numeric value, for the amount column. NaN can never reach the database. */
export const natalReportPriceAmount = (() => {
  const parsed = Number(rawNatalReportPrice.replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
})();

/** Turkish-formatted for display: 249 → "249", 249.99 → "249,99". */
/**
 * Fiyati Turk okuyucusunun bekledigi bicimde yazar.
 *
 * Kurusu olan bir fiyat her zaman iki hane gosterir. Onceden
 * `minimumFractionDigits: 0` ile yaziliyordu ve "349,90" olarak girilen fiyat
 * ekranda **349,9** cikiyordu -- sayisal olarak dogru, para olarak yanlis ve
 * sayfadaki en cok bakilan sayida yazim hatasi gibi duruyordu. Tam sayi fiyat
 * ise kurus gostermiyor: "249,00" degil "249".
 */
function fiyatYaz(tutar: number): string {
  const kurusVar = !Number.isInteger(tutar);
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: kurusVar ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(tutar);
}

export const natalReportPrice =
  natalReportPriceAmount === null ? rawNatalReportPrice : fiyatYaz(natalReportPriceAmount);

export const natalReportCurrency =
  process.env.NATAL_REPORT_CURRENCY?.trim() || "TRY";


// ---------------------------------------------------------------------------
// Shopier callback
//
// Only the secret is needed here. Shopier signs its payment notification with
// the API secret, and that signature is the only thing separating a real
// payment from anyone who guesses the callback URL — so with no secret set the
// callback refuses every request rather than trusting the body.
//
// Setting this does not change how checkout starts; the buyer still leaves for
// the hosted product page. It changes what happens when they come back: the
// order marks itself paid and the report writes itself, with no one watching.
// ---------------------------------------------------------------------------

export const shopierApiSecret = process.env.SHOPIER_API_SECRET?.trim() ?? "";

// Shopier has two integrations that both end in "tell the seller it was paid",
// and which one a seller has depends on how they set their shop up:
//
//   - Hosted checkout callback — the buyer's browser posts a form back, signed
//     with the API secret above.
//   - App Store webhook — server to server, JSON, signed with an app's own
//     webhook token, shown once when the app is created.
//
// They are unrelated credentials, so both are read and either is enough. Set
// neither and the callback refuses everything, which is the safe default: an
// unverified payment notification is just a stranger claiming they paid.
export const shopierWebhookToken = process.env.SHOPIER_WEBHOOK_TOKEN?.trim() ?? "";

export const shopierCallbackEnabled =
  shopierApiSecret.length > 0 || shopierWebhookToken.length > 0;

// ---------------------------------------------------------------------------
// Shopier Payment API
//
// The difference between this and the checkout URL above is not convenience,
// it is whether an order can be matched to a payment at all.
//
// A product link is the same URL for every buyer, so the notification that
// comes back can only be tied to a chart by guessing — newest pending order for
// that email address. One person buying twice, or two people sharing an inbox,
// and the wrong chart gets written and sent.
//
// With an API key and secret the checkout is a signed form we post, carrying
// our own reference code as `platform_order_id`. Shopier echoes it back
// verbatim, and matching stops being a guess.
//
// Both are kept. The key pair lives behind a seller-panel toggle that not every
// account has on day one, and until it does the product link still sells.
// ---------------------------------------------------------------------------

export const shopierApiKey = process.env.SHOPIER_API_KEY?.trim() ?? "";

/** Which of the seller's sites the order belongs to. One site → 1. */
export const shopierWebsiteIndex = process.env.SHOPIER_WEBSITE_INDEX?.trim() || "1";

/**
 * Where Shopier returns the buyer after payment.
 *
 * Derived from the site URL rather than configured, because there is exactly
 * one right answer and it is already known here. Shopier's panel has the same
 * setting; sending it with the form too means a panel that was never filled in
 * — or filled in with a stale domain — cannot silently strand paying customers.
 * Overridable for the rare case of testing against a tunnel.
 */
export const shopierCallbackUrl =
  process.env.SHOPIER_CALLBACK_URL?.trim() ||
  `${publicSiteUrl.replace(/\/+$/, "")}/api/natal/callback`;

/**
 * True when checkout can be started through the API rather than a bare link.
 *
 * The price has to be known too: `total_order_value` is part of the signed
 * string, and signing NaN produces a form Shopier rejects with an error the
 * buyer sees instead of a payment page.
 */
export const shopierPaymentApiEnabled =
  shopierApiKey.length > 0 &&
  shopierApiSecret.length > 0 &&
  natalReportPriceAmount !== null;

// On sale if the buyer can be sent somewhere to pay — either route qualifies.
export const natalReportEnabled =
  natalReportCheckoutUrl.length > 0 || shopierPaymentApiEnabled;

// ---------------------------------------------------------------------------
// Paid relationship (synastry) report
//
// İkinci ürün, aynı ödeme modeli. Tek dikkat edilecek yer fiyatın kendi
// bağlantısına bağlı olması: doğum haritası bağlantısına düşülseydi alıcı
// ilişki raporu için doğum haritası fiyatını öderdi ve bunu hiçbir yer
// söylemezdi. Bu yüzden geri düşüş yok — kendi ürün bağlantısı yoksa ürün
// satışta değil, ücretsiz hesaplayıcı yine de çalışıyor.
// ---------------------------------------------------------------------------

export const synastryReportCheckoutUrl =
  process.env.SYNASTRY_REPORT_CHECKOUT_URL?.trim() ?? "";

const rawSynastryReportPrice = process.env.SYNASTRY_REPORT_PRICE?.trim() || "349";

export const synastryReportPriceAmount = (() => {
  const parsed = Number(rawSynastryReportPrice.replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
})();

export const synastryReportPrice =
  synastryReportPriceAmount === null ? rawSynastryReportPrice : fiyatYaz(synastryReportPriceAmount);

export const synastryReportEnabled =
  synastryReportCheckoutUrl.length > 0 ||
  (shopierPaymentApiEnabled && synastryReportPriceAmount !== null);

// ---------------------------------------------------------------------------
// Shopier Otomatik Sipariş Bildirimi (OSB)
//
// The delivery half of selling through the plain product link, and the only
// one of Shopier's three notification mechanisms that needs no credential from
// Shopier at all: the username and password below are chosen by the seller in
// the panel and pasted here, and that shared secret is what signs the notice.
//
// This matters because it is not an alternative in practice. The payment API
// key pair is absent from most new seller panels, and the webhook token is
// shown exactly once when an app is created and cannot be recovered — so on a
// fresh account OSB is frequently the only door that can actually be opened.
//
// It is also the sturdiest: the notification is server to server, so a buyer
// who closes the tab the moment they pay still gets their report.
//
// Panel: Ek Özellikler → Sipariş Bildirimi
//        (https://www.shopier.com/m/notificationaccess.php)
// Address to register there: <site>/api/natal/bildirim
// ---------------------------------------------------------------------------

export const shopierOsbUsername = process.env.SHOPIER_OSB_KULLANICI?.trim() ?? "";
export const shopierOsbPassword = process.env.SHOPIER_OSB_SIFRE?.trim() ?? "";

/**
 * Only honour notifications for this product.
 *
 * Empty means every order on the account delivers a natal report, which is
 * correct for a shop that sells one thing and wrong the moment a second
 * product is listed. It is left empty by default because Shopier's own product
 * id is only knowable after the first real notification shows it in the log.
 */
export const shopierProductId = process.env.SHOPIER_URUN_ID?.trim() ?? "";

/** Aynı şeyin ilişki raporu karşılığı. */
export const shopierSynastryProductId =
  process.env.SHOPIER_SINASTRI_URUN_ID?.trim() ?? "";

/**
 * Bildirimdeki ürün numarasından hangi ürünün satıldığını çıkarır.
 *
 * İki ürün olduğu anda ürün numarası yalnızca bir filtre değil, bir eşleştirme
 * anahtarı: sipariş numarası taşımayan bir ödeme e-postayla eşleşiyor ve aynı
 * adresin iki farklı üründe bekleyen siparişi olabilir. Numara biliniyorsa
 * hangi siparişin ödendiği tahmin edilmiyor, okunuyor.
 *
 * Numara tanınmıyorsa null döner ve çağıran taraf eski davranışa — en yeni
 * bekleyen sipariş — geri düşer; tanımadığı bir numara yüzünden gerçek bir
 * ödemeyi düşürmek, yanlış raporu göndermekten de kötüdür.
 */
export function productForShopierIds(ids: readonly string[]): "natal" | "synastry" | null {
  if (shopierSynastryProductId && ids.includes(shopierSynastryProductId)) return "synastry";
  if (shopierProductId && ids.includes(shopierProductId)) return "natal";
  return null;
}

/** Bu hesapta tanınan tüm ürün numaraları. Boşsa filtre uygulanmaz. */
export const shopierKnownProductIds = [shopierProductId, shopierSynastryProductId].filter(
  (id) => id.length > 0,
);

export const shopierOsbEnabled =
  shopierOsbUsername.length > 0 && shopierOsbPassword.length > 0;

/**
 * True when a completed payment can reach us on its own, by any route.
 *
 * With none of these set the site can still take an order and send the buyer
 * to Shopier, but nothing will ever mark it paid: reports would wait for
 * someone to press a button in the admin panel.
 */
export const paymentNotificationsEnabled =
  shopierOsbEnabled || shopierApiSecret.length > 0 || shopierWebhookToken.length > 0;

// ---------------------------------------------------------------------------
// Seller identity
//
// Turkish distance-selling rules require the seller to be identifiable on the
// contract itself — a name, a postal address and a way to reach a human. These
// live in the environment rather than in the source because the value is a home
// address for a sole trader, and a public repository is the wrong place for it.
//
// The contract page states plainly which parts are missing rather than
// rendering a contract with blanks in it, because a contract with blanks is
// worse than an obviously unfinished one.
// ---------------------------------------------------------------------------

export const sellerLegalName = process.env.SELLER_LEGAL_NAME?.trim() ?? "";
export const sellerAddress = process.env.SELLER_ADDRESS?.trim() ?? "";
export const sellerEmail = process.env.SELLER_EMAIL?.trim() ?? "";
export const sellerPhone = process.env.SELLER_PHONE?.trim() ?? "";
/**
 * Vergi dairesi + vergi no, or MERSİS for a company.
 *
 * Optional, and the only seller field that is. Someone selling under their own
 * name has no tax registration to state, so the contract drops the line rather
 * than printing a gap they cannot fill. The fields above are not optional:
 * blank ones are rendered as visible gaps.
 */
export const sellerTaxInfo = process.env.SELLER_TAX_INFO?.trim() ?? "";

export const sellerIdentityComplete =
  sellerLegalName.length > 0 && sellerAddress.length > 0 && sellerEmail.length > 0;

/**
 * Musterinin yazabilecegi, gercekten okunan adres.
 *
 * SELLER_EMAIL bos birakilabilir, ve bos kaldiginda bu deger her yerde ayni
 * olmali. Ayni yedek sabit dort dosyada ayri ayri yaziliydi; besinci kullanim
 * yeri olan Reply-To basligi ise yedegi hic tasimiyor, dogrudan sellerEmail'i
 * okuyordu. Degisken bir gun silinirse sonuc catallanirdi: sayfalar calisan
 * bir adres gostermeye devam ederken giden e-postalarin Reply-To basligi
 * sessizce dusdurulur, ve gonderen adres noreply@astro-va.com -- MX kaydi
 * olmayan bir alan adi -- oldugu icin musterinin "cevapla" tusu bosluga
 * giderdi. Uc ayri metin ona tam olarak bunu yapmasini soyluyor.
 *
 * Tek kaynak, bes kullanim yeri. Catallanacak bir sey kalmiyor.
 */
export const supportEmail = sellerEmail || "iletisim@emoftware.com";

// Where new orders are announced. Without a webhook from the provider this is
// how the seller learns a report is waiting to be written, so it is the one
// piece that must not be forgotten when the checkout goes live.
export const orderNotifyEmail = process.env.ORDER_NOTIFY_EMAIL?.trim() ?? "";

// ---------------------------------------------------------------------------
// Elle onay — anahtar vermeyen bir sağlayıcıda teslimatın nasıl başladığı
// ---------------------------------------------------------------------------

/**
 * Ödendi haberinin kendiliğinden gelmediği kurulum.
 *
 * İki koşulun herhangi biri yetiyor ve ikisi farklı şeyler soruyor:
 *
 *   · sağlayıcı bildirim gönderebiliyor mu (iyzico link yönteminde hayır --
 *     bkz. SAGLAYICI_BILDIRIM_GONDERIYOR),
 *   · gönderebiliyorsa, doğrulayacak sır tanımlanmış mı.
 *
 * Yalnızca ikincisine bakılsaydı hesapta kalmış eski bir sağlayıcı anahtarı
 * siteye "bildirim geliyor" dedirtir ve elle onay yolunu sessizce kapatırdı:
 * ödeme alınır, satıcıya haber gitmez, sipariş beklemede kalır.
 */
export const elleOnayGerekiyor =
  !SAGLAYICI_BILDIRIM_GONDERIYOR || !paymentNotificationsEnabled;

/**
 * Elle onayın gerçekten yapılabildiği durum.
 *
 * İkisi de şart: satıcının haberi olmadan onaylayacağı bir şey yok
 * (`orderNotifyEmail`), imzasız bir onay bağlantısı da onay değil bedava rapor
 * kuponudur (`cronSecret`). Biri eksikken bağlantı hiç üretilmiyor — çalışmayan
 * bir düğme göndermektense, satıcıya kurulumun eksik olduğunu söylemek yeğdir.
 */
export const elleOnayMumkun =
  elleOnayGerekiyor && cronSecret.length > 0 && orderNotifyEmail.length > 0;

/**
 * Alıcıya verilen teslimat sözü, kurulumun gerçekten tutabildiği hâliyle.
 *
 * Otomatik bildirim varken rapor ödemeden saniyeler sonra yazılmaya başlıyor
 * ve "birkaç dakika" doğru bir cümle. Elle onayda değil: teslimat, satıcının
 * iyzico bildirimini görüp onaylamasını bekliyor. Bu satırlar sayfaların
 * içine gömülü olsaydı sağlayıcı değişimi onları yerinde bırakır ve site,
 * tutamayacağı bir söz vermeye devam ederdi -- dijital üründe alıcının haklı
 * olarak şikâyet edebileceği tam olarak bu.
 */
export const teslimatSozu = elleOnayGerekiyor
  ? "genellikle birkaç saat içinde, en geç 24 saat içinde"
  : "genellikle birkaç dakika içinde, en geç 24 saat içinde";

/** Aynı sözün cümle ortasına giren kısa hâli. */
export const teslimatSozuKisa = elleOnayGerekiyor
  ? "birkaç saat içinde"
  : "birkaç dakika içinde";

// IndexNow — pings Bing/Yandex the moment new content is published.
export const indexNowKey = process.env.INDEXNOW_KEY?.trim() ?? "";

export function getFunctionUrl(functionName: string) {
  if (!publicSupabaseUrl) {
    return "";
  }

  return `${publicSupabaseUrl}/functions/v1/${functionName}`;
}
