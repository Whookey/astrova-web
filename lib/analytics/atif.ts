// Atıf: gelen ziyaretçinin hangi videodan geldiğini taşımak.
//
// Reels motoru her videoya sabit bir kimlik (`ig_20260901_s02`) veriyor ve
// videonun gönderdiği adrese onu `utm_content` olarak ekliyor. Site tarafında
// bu parametreyi okuyan hiçbir şey yoktu: kişi geliyor, haritasını çıkarıyor,
// raporu satın alıyordu ve hangi videonun bu satışı getirdiği hiçbir yerde
// yazmıyordu. Motorun `is_skoru` hesabı — "siteye gelen ve bir şey yapan
// kişi" — bu yüzden her video için `None` dönüyordu: soru sorulabiliyordu ama
// cevap hiç kaydedilmiyordu.
//
// GA4 tek başına bu boşluğu kapatmıyor. Ödeme Shopier'in alan adında yapılıyor
// ve alıcı siteye oradan dönüyor; GA4 için bu yeni bir oturum, yönlendireni
// `shopier.com` olan bir oturum. Satın alma, onu getiren videoyla aynı oturumda
// olmadığı için kampanyaya hiç yazılmıyor. Yani ölçülmesi en çok istenen tek
// olay, ölçülemeyen tek olay.
//
// Çözüm parametreyi kendi tarafımızda tutmak: ilk karşılaşmada kurabiyeye
// yazılıyor, sipariş satırına kopyalanıyor. Shopier'e gidip dönmek bunu
// bozmuyor çünkü kimlik siparişin kendisinde duruyor.
//
// İki dokunuş ayrı tutuluyor:
//
//   · **ilk** — kişiyi Astrova'yla ilk kez tanıştıran video. Altı ay yaşıyor.
//     Bugün satın alan kişiyi üç ay önce getiren videoyu bu söylüyor.
//   · **son** — satın almadan hemen önceki video. Otuz gün yaşıyor.
//
// İkisini birden saklamanın nedeni, ikisinin farklı soruları cevaplaması:
// tanıtan videoyu yalnızca ilk dokunuş, karar anını yalnızca son dokunuş
// biliyor. Tek bir alan tutulsaydı hangisi seçilirse diğeri kaybolurdu.
//
// KİŞİSEL VERİ YOK: burada duran her şey kampanya etiketi. Ad, adres, doğum
// verisi ya da sayfa geçmişi kurabiyeye girmiyor; `Dokunus` tipi zaten başka
// bir alana izin vermiyor.

/** İlk dokunuş kurabiyesi — bir kez yazılır, üstüne yazılmaz. */
export const ILK_AD = "astrova_ilk";
/** Son dokunuş kurabiyesi — her yeni kampanya ziyaretinde tazelenir. */
export const SON_AD = "astrova_son";

export const ILK_OMUR = 60 * 60 * 24 * 180; // 180 gün
export const SON_OMUR = 60 * 60 * 24 * 30; // 30 gün

/**
 * İçerik kimliği biçimi — Reels motorundaki `icerik_kimligi()` ile aynı.
 *
 * Doğrulanıyor çünkü bu değer kurabiyeden, yani kullanıcının değiştirebildiği
 * bir yerden okunuyor ve oradan sipariş satırına yazılıyor. Biçimi
 * denetlenmemiş bir etiket, ölçüm tablosuna uydurma satırlar açardı.
 */
const KIMLIK_BICIMI = /^ig_\d{8}_s\d{2}$/;

const GUN_BICIMI = /^\d{4}-\d{2}-\d{2}$/;

export type Dokunus = {
  /** Videonun kimliği. Kampanyasız bir ziyarette null. */
  contentId: string | null;
  source: string;
  medium: string;
  campaign: string;
  /** Motorda formatın adı: "burc_uyumu", "yukselen" … */
  term: string;
  /** Dokunuşun günü (YYYY-MM-DD, UTC). */
  gun: string;
};

/**
 * Serbest metni kampanya etiketine indirger.
 *
 * İzin verilen küme dar tutuluyor: bu değerler bir insana gösterilmiyor, bir
 * tabloda gruplanıyor. Türkçe harf ya da boşluk taşıyan bir etiket iki ayrı
 * satır olarak sayılır ve karşılaştırmayı sessizce bozardı. Motor zaten ASCII
 * yazıyor; elle kurulmuş bir bağlantıdan gelen fazlalık burada düşüyor.
 */
function etiket(ham: string | null | undefined, enFazla = 40): string {
  if (!ham) return "";
  return ham
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, enFazla);
}

function kimlik(ham: string | null | undefined): string | null {
  const temiz = etiket(ham, 32);
  return KIMLIK_BICIMI.test(temiz) ? temiz : null;
}

/** Bugünün günü, UTC. Kurabiyedeki tarih sunucu saat diliminden bağımsız olmalı. */
export function bugun(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Bir adresin sorgu dizesinden dokunuşu okur.
 *
 * `null` dönüyorsa istekte ölçülecek bir şey yok — ne `utm_source` ne
 * `utm_content` var — ve çağıran taraf hiçbir şey yazmadan geçiyor. Her
 * ziyarette kurabiye tazelemek, kampanyasız gelen kişinin son dokunuşunu
 * silmek olurdu.
 */
export function dokunusOku(
  params: URLSearchParams,
  now = new Date(),
): Dokunus | null {
  const contentId = kimlik(params.get("utm_content"));
  const source = etiket(params.get("utm_source"));
  if (!contentId && !source) return null;

  return {
    contentId,
    source: source || "instagram",
    medium: etiket(params.get("utm_medium")) || "reels",
    campaign: etiket(params.get("utm_campaign")) || "astrova_reels",
    term: etiket(params.get("utm_term")),
    gun: bugun(now),
  };
}

/**
 * Dokunuşu kurabiye değerine çevirir.
 *
 * JSON yerine sorgu dizesi: kurabiye başlığında süslü parantez ve tırnak
 * kaçışlanmak zorunda ve kaçışlanmış bir JSON'u elle okumak imkânsız.
 * `URLSearchParams` iki tarafta da aynı kuralı uyguluyor, kısa duruyor ve
 * sunucu kayıtlarında gözle okunabiliyor.
 */
export function kodla(d: Dokunus): string {
  const p = new URLSearchParams();
  if (d.contentId) p.set("c", d.contentId);
  p.set("s", d.source);
  p.set("m", d.medium);
  p.set("k", d.campaign);
  if (d.term) p.set("t", d.term);
  p.set("g", d.gun);
  return p.toString();
}

/**
 * Kurabiye değerini dokunuşa çevirir.
 *
 * Bozuk ya da elle düzenlenmiş bir değer `null` dönüyor: eksik bir atıf,
 * uydurulmuş bir atıftan ucuz. Sipariş satırına yazılacak olan bu değer ve
 * yanlış bir içerik kimliği, yanlış videoyu kazanan ilan ettirir.
 */
export function coz(ham: string | null | undefined): Dokunus | null {
  if (!ham) return null;
  let p: URLSearchParams;
  try {
    p = new URLSearchParams(ham);
  } catch {
    return null;
  }

  const source = etiket(p.get("s"));
  const contentId = kimlik(p.get("c"));
  if (!source && !contentId) return null;

  const gun = (p.get("g") ?? "").slice(0, 10);

  return {
    contentId,
    source: source || "instagram",
    medium: etiket(p.get("m")) || "reels",
    campaign: etiket(p.get("k")) || "astrova_reels",
    term: etiket(p.get("t")),
    gun: GUN_BICIMI.test(gun) ? gun : "",
  };
}

/** Sipariş satırına yazılacak alanlar. Kolonlar yoksa düşürülebilsin diye ayrı. */
export type AtifAlanlari = {
  content_id: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  ilk_content_id: string | null;
  ilk_source: string | null;
  ilk_gun: string | null;
};

/**
 * İki dokunuştan sipariş satırının atıf alanlarını kurar.
 *
 * Son dokunuş yoksa ilk dokunuş son dokunuş sayılıyor: kişi kampanyayla bir
 * kez gelip aynı oturumda satın aldıysa iki dokunuş da aynı ve son sütunu boş
 * bırakmak, o satışı "atıfsız" göstermek olurdu.
 */
export function atifAlanlari(ilk: Dokunus | null, son: Dokunus | null): AtifAlanlari | null {
  const sonuncu = son ?? ilk;
  if (!sonuncu && !ilk) return null;
  return {
    content_id: sonuncu?.contentId ?? null,
    utm_source: sonuncu?.source ?? null,
    utm_medium: sonuncu?.medium ?? null,
    utm_campaign: sonuncu?.campaign ?? null,
    utm_term: sonuncu?.term || null,
    ilk_content_id: ilk?.contentId ?? null,
    ilk_source: ilk?.source ?? null,
    ilk_gun: ilk?.gun || null,
  };
}
