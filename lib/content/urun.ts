// Satılan iki ürünün adı, özeti ve çağrı metni — tek yerde.
//
// Ad üç ayrı yerde geçiyor: satış kartında, mesafeli satış sözleşmesinde ve
// schema.org ürün verisinde. Üçü ayrı ayrı yazıldığı sürece birbirinden
// kayıyordu; sözleşmede "Detaylı Doğum Haritası Raporu" yazarken sayfada başka
// bir ad görünmesi, dijital üründe alıcının şikâyet edebileceği bir tutarsızlık.
// Sözleşme sayfası da bu dosyadan okuyor, o yüzden ad değiştiğinde ikisi
// birlikte değişiyor.
//
// Adlar bilerek "ne aldığını" söylüyor, ürünün teknik biçimini değil.
// "Detaylı rapor" bir dosya tarifiydi; müşterinin satın aldığı şey dosya değil,
// kendi haritasının ne anlattığı.

export const URUN = {
  natal: {
    /** Sözleşmede, schema.org'da ve satış kartının başlığında geçen tam ad. */
    ad: "Kişiye Özel Doğum Haritası Analizi",
    /** Dar yerlerde: şerit, sabit çubuk, menü. */
    kisa: "Kişisel analiz",
    /** Satın alma düğmesi. Ürün adını değil, kullanıcının yaptığı şeyi söylüyor. */
    cta: "Kişisel Analizimi Al",
    /** Fiyatın hemen altındaki tek cümlelik karşılık. */
    ozet: "Haritandaki gezegenlerin, evlerin ve açıların sana özel yorumu.",
  },
  sinastri: {
    ad: "Kişiye Özel İlişki Analizi",
    kisa: "İlişki analizi",
    cta: "İlişki Analizimizi Al",
    ozet: "İki haritanız arasındaki açıların ve ev bindirmelerinin size özel yorumu.",
  },
} as const;

/**
 * Şu an aktif olan ödeme sağlayıcısı — TEK karar noktası.
 *
 * Burada bir gerçek yaşandı: ad (ODEME_SAGLAYICI) ve bildirim kabiliyeti
 * (SAGLAYICI_BILDIRIM_GONDERIYOR) önce ayrı iki sabitti. Site iyzico'ya
 * geçerken ikisi birlikte değişti, ama site Shopier'e geri dönünce yalnızca
 * biri hatırlandı: sayfalar "iyzico'nun sayfası" yazmaya devam ederken
 * NATAL_REPORT_CHECKOUT_URL zaten shopier.com'a işaret ediyordu, ve elle onay
 * mantığı çalışan bir Shopier webhook'unu görmezden gelip her siparişi
 * satıcının tıklamasına bağlıyordu. İkisi de sessizdi -- alıcı yanlış bir
 * cümle okuyup doğru yere gidiyordu, satıcı gereksiz yere postaları tek tek
 * onaylıyordu.
 *
 * İki sabit yerine tek seçim: sağlayıcı değişimi artık bu satırı değiştirmek,
 * ve aşağıdaki tabloda o sağlayıcının adı ile bildirim kabiliyeti birlikte
 * geliyor -- biri değişip diğeri unutulamaz.
 */
type SaglayiciKimlik = "shopier" | "iyzico";

const AKTIF_SAGLAYICI: SaglayiciKimlik = "shopier";

/**
 * Her sağlayıcının sabit iki özelliği: alıcıya söylenen adı, ve ödemenin
 * gerçekleştiğini sunucumuza kendiliğinden haber verip veremediği.
 *
 * İkincisi bir ayar değil, sağlayıcının kendi özelliği. Shopier'de üç ayrı
 * bildirim yolu var (hosted-checkout callback, App Store webhook, OSB) ve en
 * az biri her hesapta açılabiliyor. iyzico'nun link yönteminde ise hiç yok:
 * "Link Yöntemi'nde API, güvenlik anahtarları bulunmaması sebebiyle internet
 * sitesine entegre edilememektedir" -- webhook imzası da o anahtarla
 * üretildiği için bildirim kapalı değil, mekanizması yok.
 *
 * Gerçek kimlik bilgisinin dolu olup olmadığını bu tablo bilmiyor ve
 * bilmemeli: SHOPIER_WEBHOOK_TOKEN boşsa Shopier yine bildirim
 * GÖNDEREBİLEN bir sağlayıcı, yalnızca bu kurulumda söylenmemiş. O ayrım
 * lib/config/env.ts içindeki paymentNotificationsEnabled'ın işi.
 */
const SAGLAYICI_TANIMLARI: Record<
  SaglayiciKimlik,
  { readonly ad: string; readonly bildirimGonderebilir: boolean }
> = {
  shopier: { ad: "Shopier", bildirimGonderebilir: true },
  iyzico: { ad: "iyzico", bildirimGonderebilir: false },
};

/** Ödemenin alındığı yerin adı — alıcıya söylenen hâliyle. */
export const ODEME_SAGLAYICI = SAGLAYICI_TANIMLARI[AKTIF_SAGLAYICI].ad;

/** Sağlayıcı, ödemenin gerçekleştiğini sunucumuza haber verebiliyor mu. */
export const SAGLAYICI_BILDIRIM_GONDERIYOR: boolean =
  SAGLAYICI_TANIMLARI[AKTIF_SAGLAYICI].bildirimGonderebilir;

/** Ödeme kararını kolaylaştıran, hepsi doğrulanabilir dört madde. */
export const GUVEN_MADDELERI = [
  "Kişiye özel — şablon değil",
  "Tek seferlik ödeme, abonelik yok",
  "PDF olarak e-postana gelir",
  `Kart bilgilerin ${ODEME_SAGLAYICI} tarafında kalır`,
] as const;
