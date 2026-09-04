import { createHmac, timingSafeEqual } from "node:crypto";
import { cronSecret, elleOnayMumkun, publicSiteUrl } from "@/lib/config/env";
import { siparisKoduGecerli } from "./siparis-kodu";

// "Bu ödeme gerçekten geldi" demenin tek yolu.
//
// iyzico'nun link yöntemi bize hiçbir şey göndermiyor: ne imzalı bir bildirim,
// ne alıcıyı geri getiren bir dönüş adresi (bkz. lib/config/env.ts). Ödemenin
// olduğunu bilen tek yer satıcının kendi gelen kutusu -- iyzico her satış için
// oraya bir bildirim atıyor. Teslimatı başlatan hareket bu yüzden bir tıklama,
// ve tıklamanın kimden geldiği ancak imzayla söylenebiliyor.
//
// İmzasız bir onay adresi, adresi tahmin eden herkese bedava rapor veren bir
// uç olurdu: sipariş kodları altı karakter ve kodu bilen kişi zaten alıcının
// kendisi -- yani imzasız hâlde ödemeden raporu almanın yolu, kendi kodunu
// adrese yazmaktan ibaret olurdu.
//
// Sır olarak CRON_SECRET kullanılıyor, yeni bir anahtar üretilmiyor. Aynı
// güvenlik sınıfında ve zaten tanımlı olmak zorunda (teslimat süpürgesi onunla
// çalışıyor); ikinci bir anahtar, kurulum sırasında unutulabilecek ikinci bir
// alan demekti. Sırrın kendisi hiçbir yere yazılmıyor: adrese giden değer
// yalnızca o siparişe ait HMAC, ve bir siparişin imzası başka bir siparişi
// açmıyor.

/**
 * İmzanın neyi imzaladığını söyleyen etiket.
 *
 * Aynı sır ileride başka bir bağlantı türünü de imzalarsa (iade, iptal),
 * etiketsiz imzalar birbirinin yerine geçebilirdi: teslimat için üretilmiş bir
 * imza, aynı kodla iptal bağlantısını da açardı. Etiket bunu imkânsız kılıyor
 * ve sürüm numarası, biçim değişirse eski bağlantıların sessizce değil açıkça
 * geçersiz olmasını sağlıyor.
 */
const ETIKET = "teslim-onayi/v1";

function imzaUret(referenceCode: string): string {
  return createHmac("sha256", cronSecret).update(`${ETIKET}:${referenceCode}`).digest("hex");
}

/**
 * Satıcının e-postasına giden tek tıklık onay adresi.
 *
 * Kurulum eksikse (sır yok, ya da bildirim adresi yok) null dönüyor ve çağıran
 * taraf düğmeyi hiç çizmiyor. Çalışmayan bir düğme göndermek, satıcıya
 * teslimatın hazır olduğunu söyleyip olmayan bir kapıyı göstermek olurdu.
 */
export function teslimOnayBaglantisi(referenceCode: string): string | null {
  if (!elleOnayMumkun || !siparisKoduGecerli(referenceCode)) return null;

  const taban = publicSiteUrl.replace(/\/+$/, "");
  const adres = new URL(`${taban}/api/natal/onay`);
  adres.searchParams.set("kod", referenceCode);
  adres.searchParams.set("imza", imzaUret(referenceCode));
  return adres.toString();
}

/**
 * Gelen imzayı doğrular.
 *
 * Sabit zamanda karşılaştırılıyor: düz `!==` imzayı, yanıt süresini yeterince
 * çok ölçen birine karakter karakter sızdırır. Uzunluk farkı zaten eşitsizlik
 * demek ve `timingSafeEqual` farklı uzunlukta atıyor, o yüzden önce o
 * bakılıyor.
 */
export function teslimOnayImzasiGecerli(referenceCode: string, imza: string): boolean {
  if (!cronSecret || !siparisKoduGecerli(referenceCode)) return false;

  const gelen = Buffer.from(imza.trim().toLowerCase());
  const beklenen = Buffer.from(imzaUret(referenceCode));
  if (gelen.length !== beklenen.length) return false;

  return timingSafeEqual(gelen, beklenen);
}
