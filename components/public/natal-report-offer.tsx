"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics/track";

// The paid offer, shown under a chart the visitor has already seen.
//
// Placement is the whole argument: someone looking at their own chart has just
// been given a reason to want more of it, which is the only moment the upsell
// is not an interruption. Nothing is hidden behind it — the free chart above is
// complete — so this sells depth, not access.

export type PaidReportConfig = {
  enabled: boolean;
  price: string;
  currency: string;
  /**
   * True when checkout goes through Shopier's Payment API, which will not
   * accept a form without a buyer name. False for the plain product link, where
   * asking for one would be a field with nothing behind it.
   */
  requiresBuyerDetails: boolean;
};

type Props = {
  config: PaidReportConfig;
  payload: {
    email: string;
    birthDate: string;
    birthTime: string;
    cityName: string;
    hasBirthTime: boolean;
  };
};

const INCLUDED = [
  "On gezegenin tamamı için burç, ev ve açı yorumu — özet değil, tek tek",
  "Yükselen ve tepe noktası üzerinden kariyer ve görünürlük okuması",
  "En sıkı beş açının ne anlama geldiği ve nasıl çalıştığı",
  "Element ve nitelik dengenin günlük hayatta nereye denk düştüğü",
  "Satürn ve Jüpiter yerleşimlerine göre önümüzdeki dönem",
  "PDF olarak e-postana — ödeme onayından sonra genellikle birkaç dakika içinde",
];

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

// Sunucudaki parseNatalRequest ile aynı kural: burada geçen bir adres orada
// da geçsin, kullanıcı "sipariş başlatılamadı" diye anlamsız bir hata görmesin.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Checkout = { action: string; fields: Record<string, string> };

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
function CheckoutForm({ checkout }: Readonly<{ checkout: Checkout }>) {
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
function LinkHandoff({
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
        Shopier&apos;e girdiğin e-posta adresi, ödemeni haritanla eşleştiren şey. Aynı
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

export function NatalReportOffer({ config, payload }: Props) {
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  // Harita formunda e-posta isteğe bağlı; rapor ise yalnızca e-postayla teslim
  // ediliyor. Adres vermeden hesaplayan ziyaretçi satın almaya kalktığında
  // sipariş ucu "Geçerli bir e-posta adresi gir" diyordu ve kartta girecek
  // alan yoktu — yukarı çıkıp haritayı baştan hesaplamak gerekiyordu. Alan
  // yalnızca adres gerçekten eksikken görünür.
  const [emailInput, setEmailInput] = useState("");
  // Distance-selling rules want the contract accepted before payment starts,
  // by an affirmative act. A pre-ticked box is not one, so this starts false
  // and the button stays disabled until the buyer ticks it themselves.
  const [accepted, setAccepted] = useState(false);

  const symbol = CURRENCY_SYMBOL[config.currency] ?? config.currency;
  const nameMissing = config.requiresBuyerDetails && buyerName.trim().length < 2;
  const needsEmail = !EMAIL_PATTERN.test(payload.email);
  const email = needsEmail ? emailInput.trim().toLowerCase() : payload.email;
  const emailMissing = !EMAIL_PATTERN.test(email);

  async function handleBuy() {
    if (!accepted) {
      setError("Devam etmek için mesafeli satış sözleşmesini onaylaman gerekiyor.");
      return;
    }
    if (emailMissing) {
      setError("Raporun buraya gönderilecek — geçerli bir e-posta adresi gir.");
      return;
    }
    if (nameMissing) {
      setError("Faturan için adını ve soyadını gir.");
      return;
    }

    setBusy(true);
    setError(null);

    // Odemeye gecis niyeti burada olusuyor: sozlesme onaylanmis, alan
    // dogrulamalari gecilmis, siparis kaydi istenmek uzere. Dugmeye her
    // basista degil, gercekten ilerleyende sayilmasi kasitli.
    track("checkout_clicked", {
      calculator: "natal",
      value: Number(config.price.replace(/\./g, "").replace(",", ".")) || undefined,
      currency: config.currency,
      placement: "offer",
    });

    try {
      const response = await fetch("/api/natal/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          // Haritayı adres vermeden hesaplayan ziyaretçinin bu kartta girdiği
          // adres. Doluysa payload'daki boş değeri ezer.
          email,
          buyerName: buyerName.trim(),
          buyerPhone: buyerPhone.trim(),
        }),
      });
      const data = (await response.json()) as {
        success?: boolean;
        data?: {
          referenceCode?: string;
          checkoutUrl?: string;
          checkout?: { action?: string; fields?: Record<string, string> };
        };
        error?: { message?: string };
      };

      const nextCheckout = data.data?.checkout;
      const checkoutUrl = data.data?.checkoutUrl;

      if (!response.ok || !data.success || (!checkoutUrl && !nextCheckout?.action)) {
        setError(data.error?.message ?? "Sipariş başlatılamadı. Birazdan tekrar dene.");
        setBusy(false);
        return;
      }

      // Shown before leaving so the code survives the navigation: on the plain
      // product link the buyer pastes it into the order note, and on either
      // route it is what they quote if they need to ask about the order.
      setReference(data.data?.referenceCode ?? null);

      if (nextCheckout?.action && nextCheckout.fields) {
        setCheckout({ action: nextCheckout.action, fields: nextCheckout.fields });
        return;
      }

      // Not a redirect: see LinkHandoff. The code has to be read before the
      // buyer leaves, because on this route it is what ties the payment back
      // to their chart.
      setHandoffUrl(checkoutUrl as string);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
      setBusy(false);
    }
  }

  return (
    <section className="card offer-card">
      {/* The product, its contents and its price are described whether or not a
          checkout exists yet. Only the button depends on configuration: a
          payment provider reviewing the site has to find a real product page,
          and hiding everything until their own URL exists is circular. */}
      <div className="offer-card__head">
        <div>
          <span className="eyebrow">Detaylı rapor</span>
          <h2 className="section-title">Haritanın tam yorumu</h2>
        </div>
        <p className="offer-card__price">
          <strong>
            {symbol}
            {config.price}
          </strong>
          <span className="tiny-copy">tek seferlik</span>
        </p>
      </div>

      <p className="page-copy">
        Yukarıdaki özet haritanın iskeletini veriyor. Detaylı rapor, on gezegenin her birini
        kendi burcu, evi ve açılarıyla birlikte ele alan uzun bir okuma — kişiye özel yazılır,
        şablon değildir.
      </p>

      {/* Metni görmeden ödeme yapılan bir üründü: örnek rapor, fiyatın hemen yanında. */}
      <p className="tiny-copy">
        Nasıl bir metin olduğunu önce görmek istersen{" "}
        <a href="/ornek-rapor">tam bir örnek raporu</a> yayınladık — kısaltılmamış, kilitsiz.
      </p>

      <ul className="offer-card__list">
        {INCLUDED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      {config.enabled && checkout ? (
        /* The order is recorded and the buyer is on their way out. The form
           replaces the buy controls rather than sitting under them: leaving a
           live "Detaylı raporu al" button on screen invites a second click,
           and a second click is a second order row for one buyer. */
        <>
          {reference ? (
            <p className="message--success" role="status">
              Sipariş referansın: <strong>{reference}</strong>
            </p>
          ) : null}
          <CheckoutForm checkout={checkout} />
        </>
      ) : config.enabled && handoffUrl ? (
        <LinkHandoff url={handoffUrl} reference={reference} email={email} />
      ) : config.enabled ? (
        <>
          {/* Teslimat kanalı bu adres. Harita formunda boş bırakıldıysa satın
              alma burada kesiliyordu; alan yalnızca o durumda çıkıyor, adres
              zaten verildiyse aynı şeyi iki kez sormuyoruz. */}
          {needsEmail ? (
            <div className="offer-card__fields">
              <div className="field">
                <label htmlFor="offer-email">E-posta adresin</label>
                <input
                  id="offer-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="ornek@eposta.com"
                  value={emailInput}
                  onChange={(event) => {
                    setEmailInput(event.target.value);
                    setError(null);
                  }}
                />
                <span className="tiny-copy">
                  Raporun PDF olarak buraya gelecek. Ödemeyi de bu adresle yaparsan siparişin
                  haritanla kendiliğinden eşleşir.
                </span>
              </div>
            </div>
          ) : null}

          {config.requiresBuyerDetails ? (
            <div className="offer-card__fields">
              <div className="field">
                <label htmlFor="buyer-name">Adın ve soyadın</label>
                <input
                  id="buyer-name"
                  type="text"
                  autoComplete="name"
                  value={buyerName}
                  maxLength={80}
                  placeholder="Ayşe Yılmaz"
                  onChange={(event) => {
                    setBuyerName(event.target.value);
                    setError(null);
                  }}
                />
                <span className="tiny-copy">Faturanda ve raporunun kapağında görünür.</span>
              </div>

              <div className="field">
                <label htmlFor="buyer-phone">Telefon (isteğe bağlı)</label>
                <input
                  id="buyer-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={buyerPhone}
                  maxLength={20}
                  placeholder="05XX XXX XX XX"
                  onChange={(event) => setBuyerPhone(event.target.value)}
                />
                <span className="tiny-copy">
                  Yalnızca ödemede bir sorun çıkarsa sana ulaşmak için.
                </span>
              </div>
            </div>
          ) : null}

          <label className="offer-card__consent">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => {
                setAccepted(event.target.checked);
                if (event.target.checked) setError(null);
              }}
            />
            <span className="tiny-copy">
              <a href="/mesafeli-satis-sozlesmesi" target="_blank" rel="noopener noreferrer">
                Mesafeli satış sözleşmesini
              </a>{" "}
              ve{" "}
              <a href="/teslimat-ve-iade" target="_blank" rel="noopener noreferrer">
                teslimat ve iade koşullarını
              </a>{" "}
              okudum, onaylıyorum. Raporum teslim edildikten sonra cayma hakkımın
              bulunmadığını biliyorum.
            </span>
          </label>

          <div className="button-row">
            <button
              className="button"
              type="button"
              onClick={handleBuy}
              disabled={busy || !accepted || nameMissing || emailMissing}
            >
              {busy ? "Ödeme sayfasına gidiliyor…" : "Detaylı raporu al"}
            </button>
          </div>

          {/* No reference code here. Setting one always moves the card to a
              handoff view — the signed form or the product link — so a code
              rendered under a still-live buy button would be unreachable. */}

          {error ? (
            <p className="message--error" role="alert">
              {error}
            </p>
          ) : null}

          <p className="tiny-copy">
            Ödeme güvenli ödeme sağlayıcısı üzerinden alınır; kart bilgilerin Astrova&apos;ya
            hiçbir zaman ulaşmaz. Ödemen onaylanınca rapor otomatik hazırlanır; genellikle birkaç
            dakika, en geç 24 saat içinde e-postana PDF olarak gelir. Fiziksel
            kargo yoktur.
          </p>
        </>
      ) : (
        <p className="message" role="status">
          Rapor <strong>çok yakında</strong> satışa çıkıyor. E-posta adresin listede olduğu
          için satış başladığında ilk sana haber vereceğiz — ayrıca bu haritanın kopyası da
          adresine gönderildi.
        </p>
      )}
    </section>
  );
}
