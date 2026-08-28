"use client";

import { useEffect, useRef, useState } from "react";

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
 * The handoff for the plain product link.
 *
 * On this route Shopier is never told which chart was bought — the link is the
 * same URL for every buyer — so the order has to be matched afterwards.
 *
 * The instruction here used to be "paste this code into Shopier's order note".
 * It cannot be followed: the product page has no note field (checked
 * 28.08.2026), so a buyer looking for one finds nothing and leaves the payment
 * page less sure than they arrived. What actually matches the payment to a
 * chart on this route is the **email address** — the notification carries it,
 * and the newest pending order for that address is the one claimed.
 *
 * So the address leads and the code follows. The code is still worth showing:
 * it is what opens /raporumu-bul if the mail never lands, and it is what the
 * buyer quotes when they write in. But it is presented as their order number,
 * not as a step they have to perform.
 *
 * The redirect is deliberately not automatic: the buyer stops on a screen whose
 * only job is to tell them which address to pay with, and leaves by pressing a
 * button.
 */
export function LinkHandoff({
  url,
  reference,
  email,
}: Readonly<{ url: string; reference: string | null; email: string }>) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="offer-card__handoff">
      <p className="message--success" role="status">
        Ödemeyi <strong>{email}</strong> adresiyle yap.
      </p>
      <p className="page-copy">
        Shopier&apos;e girdiğin e-posta adresi, ödemeni siparişinle eşleştiren şey. Aynı
        adresi kullanırsan raporun kendiliğinden yazılıp buraya gelir.
      </p>

      {reference ? (
        <>
          <p className="tiny-copy">
            Sipariş numaran <strong>{reference}</strong> — bunu bir yere not et. Rapor
            e-postan gelmezse doğum tarihinle birlikte{" "}
            <a href="/raporumu-bul">raporumu bul</a> sayfasında işine yarar.
          </p>
          <div className="button-row">
            <button
              className="button--ghost"
              type="button"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(reference)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false));
              }}
            >
              {copied ? "Kopyalandı" : "Numarayı kopyala"}
            </button>
          </div>
        </>
      ) : null}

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
