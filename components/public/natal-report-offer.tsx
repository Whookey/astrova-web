"use client";

import { useState } from "react";
import { track } from "@/lib/analytics/track";
import type { NatalChart } from "@/lib/astrology/natal";
import { buildOfferHooks, buildOfferLede } from "@/lib/content/natal-offer-hooks";
import {
  CheckoutForm,
  ContractConsent,
  CURRENCY_SYMBOL,
  EMAIL_PATTERN,
  LinkHandoff,
  type Checkout,
} from "./checkout-handoff";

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
  /**
   * Ziyaretçinin ekranda duran haritası. Teklifin metnini kişiselleştirmek
   * için: aynı kartı herkese göstermek, kartı bir ürün tarifine çeviriyordu.
   */
  chart: NatalChart;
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

export function NatalReportOffer({ config, chart, payload }: Props) {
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
  // Haritadan türeyen metin. Hesap ucuz ve saf; her çizimde yeniden
  // üretilmesinin sakıncası yok, aynı harita aynı cümleleri veriyor.
  const lede = buildOfferLede(chart);
  const hooks = buildOfferHooks(chart);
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

      // Shown before leaving so the code survives the navigation: it is what
      // opens /raporumu-bul if the mail never lands, and what the buyer quotes
      // if they need to ask about the order.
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
    <section className="card offer-card" id="detayli-rapor">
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

      <p className="page-copy">{lede}</p>

      {/* Kancalar: raporun bu kişiye ne söyleyeceği, bu kişinin kendi
          yerleşimleriyle. Ürün tarifi listesi ("on gezegenin tamamı…") aşağıda
          duruyor ve orada kalmalı — önce merak, sonra içindekiler. */}
      <ul className="offer-hooks">
        {hooks.map((hook) => (
          <li key={hook.yerlesim}>
            <span className="offer-hooks__where">{hook.yerlesim}</span>
            <span className="offer-hooks__what">{hook.soru}</span>
          </li>
        ))}
      </ul>

      <p className="page-copy">
        Rapor bu soruların hepsini tek tek yanıtlıyor — on gezegenin her birini kendi burcu,
        evi ve açılarıyla ele alan uzun bir okuma. Kişiye özel yazılır, şablon değildir.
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

          <ContractConsent
            accepted={accepted}
            onChange={(next) => {
              setAccepted(next);
              if (next) setError(null);
            }}
          />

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
