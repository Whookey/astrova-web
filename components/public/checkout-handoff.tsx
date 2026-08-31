"use client";

import { useEffect, useRef } from "react";

// Ödeme sayfasına devir ekranları.
//
// İki ürün de aynı sağlayıcıya, aynı iki yoldan çıkıyor — imzalı form ya da düz
// ürün bağlantısı — ve ikisinin de zor kısmı görsel değil, davranışsal: alıcı
// parasını vermeye çoktan karar vermişken ekranın ona ne söylediği. Bu yüzden
// bileşenler paylaşımda: ilişki raporunda kopyalansalardı, birinde düzeltilen
// bir kenar durum diğerinde durmaya devam ederdi.

export type Checkout = { action: string; fields: Record<string, string> };

export const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

// Sunucudaki parseNatalRequest ile aynı kural: burada geçen bir adres orada
// da geçsin, kullanıcı "sipariş başlatılamadı" diye anlamsız bir hata görmesin.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * The hand-off to Shopier.
 *
 * A real form, rendered into the page and submitted — not a redirect. The
 * fields are signed as a set and have to arrive as a set, and a GET could not
 * carry them without putting the signature in a URL, where it would be written
 * into history, server logs and the referrer header.
 *
 * It submits itself on mount, and it also has a button. The button is the point:
 * auto-submission fails quietly in more situations than it should — an extension
 * that blocks scripted navigation, a back-button restore, a browser that refuses
 * a submit it did not connect to a gesture — and a buyer who has already agreed
 * to pay must never be left looking at a page that has stopped explaining
 * itself. Without the button that failure is invisible and looks like the site
 * is broken; with it, the worst case costs one click.
 */
export function CheckoutForm({ checkout }: Readonly<{ checkout: Checkout }>) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.submit();
  }, []);

  return (
    <form
      ref={formRef}
      method="POST"
      action={checkout.action}
      acceptCharset="UTF-8"
      className="offer-card__handoff"
    >
      {Object.entries(checkout.fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <p className="message" role="status">
        Shopier&apos;in güvenli ödeme sayfasına yönlendiriliyorsun. Birkaç saniye içinde
        açılmazsa aşağıdaki düğmeye bas.
      </p>
      <div className="button-row">
        <button className="button" type="submit">
          Ödeme sayfasını aç
        </button>
      </div>
    </form>
  );
}

/**
 * Düz ürün bağlantısında yedek ekran.
 *
 * Artık asıl yol bu değil: satın al düğmesi doğrudan ödeme sayfasına götürüyor.
 * Bu ekran yalnızca o gidiş gerçekleşmediğinde görünüyor — eklenti engeli,
 * geri tuşuyla dönen bir sayfa, betiği durduran bir tarayıcı. Parasını vermeye
 * karar vermiş biri, kendini açıklamayı bırakmış bir ekranda kalmamalı.
 *
 * Eskiden burada iki şey daha vardı ve ikisi de kaldırıldı: "ödemeyi şu adresle
 * yap" uyarısı ve not edilecek bir sipariş numarası. Adres artık yalnızca
 * Shopier'de bir kez yazılıyor; numara ise tarayıcıda duruyor, alıcı geri
 * döndüğünde siparişi kendiliğinden bulunuyor.
 */
export function LinkHandoff({ url }: Readonly<{ url: string }>) {
  return (
    <div className="offer-card__handoff">
      <p className="message" role="status">
        Ödeme sayfası açılmadıysa aşağıdaki düğmeye bas.
      </p>
      <div className="button-row">
        <a className="button" href={url} rel="noopener">
          Ödeme sayfasına git
        </a>
      </div>
    </div>
  );
}

/**
 * Mesafeli satış onayı.
 *
 * Ön işaretli kutu olumlu bir irade beyanı değil, o yüzden her iki üründe de
 * boş başlıyor ve düğme onaylanana kadar kapalı kalıyor.
 */
export function ContractConsent({
  accepted,
  onChange,
}: Readonly<{ accepted: boolean; onChange: (next: boolean) => void }>) {
  return (
    <label className="offer-card__consent">
      <input
        type="checkbox"
        checked={accepted}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="tiny-copy">
        <a href="/mesafeli-satis-sozlesmesi" target="_blank" rel="noopener noreferrer">
          Mesafeli satış sözleşmesini
        </a>{" "}
        ve{" "}
        <a href="/teslimat-ve-iade" target="_blank" rel="noopener noreferrer">
          teslimat ve iade koşullarını
        </a>{" "}
        okudum, onaylıyorum. Raporum teslim edildikten sonra cayma hakkımın bulunmadığını
        biliyorum.
      </span>
    </label>
  );
}
