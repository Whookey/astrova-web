/**
 * Huni olaylari — var olan GA4 kurulumunun uzerine, ek altyapi olmadan.
 *
 * Neden ayri bir dosya: olaylar birkac bilesenden atiliyor ve hepsinin
 * `window.gtag` var mi diye ayri ayri bakmasi, isim uydurmasi ve riza
 * durumunu dusunmesi gerekmesin. Tek kapi olunca hangi olaylarin var
 * oldugu da tek yerden okunuyor.
 *
 * Riza: GA betigi yalnizca ziyaretci cerez bannerinda kabul ettikten sonra
 * yukleniyor (components/ui/analytics-loader.tsx). Reddedildiginde `gtag`
 * hic tanimlanmiyor, dolayisiyla buradaki cagrilar sessizce dusuyor --
 * ayrica bir bayrak tutmaya gerek yok, kontrolun kendisi rizadir.
 *
 * NE GONDERILMEZ: dogum tarihi, dogum saati, dogum sehri, e-posta adresi,
 * ad, telefon, siparis referans kodu, harita sonuclari. Bunlarin hicbiri
 * olay parametrelerine girmiyor; asagidaki tip zaten yalnizca sayilabilir
 * alanlara izin veriyor.
 */

type EventName =
  | "calculator_started"
  | "calculator_completed"
  | "chart_viewed"
  | "premium_cta_clicked"
  | "checkout_clicked"
  | "purchase_success"
  // E-posta listesi sitenin Google'a ve Shopier'e bagli olmayan tek varligi;
  // hangi sayfanin abone getirdigi olculemedigi surece nereye yatirim
  // yapilacagi da bilinemiyor.
  | "newsletter_signup";

/** Yalnizca kategorik/sayisal alanlar — serbest metin bilerek yok. */
type EventParams = {
  /** Hangi hesaplayici: "natal" | "rising" | "sun" ... */
  calculator?: string;
  /** Dogum saati girildi mi — kisiyi tanimlamaz, sonucun kapsamini anlatir. */
  has_birth_time?: boolean;
  /** Odeme adiminda urunun fiyati ve para birimi. */
  value?: number;
  currency?: string;
  /** CTA'nin sayfadaki yeri: "hero" | "offer" | "content" ... */
  placement?: string;
};

type Gtag = (command: "event", name: string, params?: Record<string, unknown>) => void;

export function track(name: EventName, params: EventParams = {}): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag !== "function") return;
  try {
    gtag("event", name, params);
  } catch {
    // Olcum, olctugu akisi hicbir kosulda kirmamali.
  }
}
