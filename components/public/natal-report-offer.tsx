"use client";

import { useState } from "react";
import Link from "next/link";
import { track } from "@/lib/analytics/track";
import type { NatalChart } from "@/lib/astrology/natal";
import { buildOfferHooks, buildOfferLede } from "@/lib/content/natal-offer-hooks";
import { GUVEN_MADDELERI, URUN } from "@/lib/content/urun";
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

// Satin alan kisinin gercekte merak ettigi seyler, onun kendi diliyle.
//
// Urun tarifi ("on gezegenin burc, ev ve aci yorumu") dogru ama satin alma
// kararini vermeyen bir cumle: kimse sabah kalkip "aci yorumu" aramiyor.
// Astrolojik terimler asagidaki icindekiler listesinde duruyor ve orada
// kalmali -- once neyi ogrenecegini, sonra nasil anlatildigini.
const SORULAR = [
  "İlişkilerde neden hep aynı yere geliyorum?",
  "Neden bazı şeyleri kafama bu kadar takıyorum?",
  "Kariyerimde nereye doğru gidiyorum, neden bazı işler bana ağır geliyor?",
  "Yakınlarımın gördüğü ben ile içeriden hissettiğim ben neden farklı?",
];

const INCLUDED = [
  "On gezegenin tamamı için burç, ev ve açı yorumu — özet değil, tek tek",
  "Yükselen ve tepe noktası üzerinden kariyer ve görünürlük okuması",
  "En sıkı beş açının ne anlama geldiği ve nasıl çalıştığı",
  "Satürn ve Jüpiter yerleşimlerine göre önümüzdeki dönem",
];

export function NatalReportOffer({ config, chart, payload }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const [buyerName, setBuyerName] = useState("");
  // Adres artık burada sorulmuyor.
  //
  // Alıcı e-postasını Shopier'in ödeme sayfasında zaten yazıyor ve rapor oraya
  // gidiyor. Aynı bilgiyi bir de burada istemek, iki adresin birbirini tutması
  // şartını doğuruyordu; tutmadığında ödeme haritayla eşleşmiyor ve alıcı
  // ödediği raporu alamıyordu.
  //
  // Tek istisna Shopier'in Ödeme API'si: o yol imzalı formda alıcının adresini
  // istiyor ve boş formu reddediyor. Anahtar çifti tanımlıysa alan geri geliyor.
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
  // Harita formunda adres verilmişse kullanılıyor; verilmemişse boş gidiyor ve
  // sipariş satırına ödeme bildirimiyle yazılıyor.
  const email = EMAIL_PATTERN.test(payload.email)
    ? payload.email
    : emailInput.trim().toLowerCase();
  const emailMissing = config.requiresBuyerDetails && !EMAIL_PATTERN.test(email);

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

      if (nextCheckout?.action && nextCheckout.fields) {
        setCheckout({ action: nextCheckout.action, fields: nextCheckout.fields });
        return;
      }

      // Doğrudan ödeme sayfasına. Araya bir ekran daha koymanın tek sebebi
      // alıcıya "şu adresle öde" demekti; o şart kalkınca ekran da kalktı.
      // Yedek ekran yine de yerinde duruyor: gidiş gerçekleşmezse görünür.
      setHandoffUrl(checkoutUrl as string);
      window.location.assign(checkoutUrl as string);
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
          <span className="eyebrow">Kişiye özel</span>
          <h2 className="section-title">{URUN.natal.ad}</h2>
          <p className="offer-card__sub">{URUN.natal.ozet}</p>
        </div>
        <p className="offer-card__price">
          <strong>
            {symbol}
            {config.price}
          </strong>
          <span className="tiny-copy">tek seferlik</span>
        </p>
      </div>

      {/* Once insanin kendi sorusu, sonra haritadan turetilen kanca, en son
          icindekiler. Sirali okundugunda "bu benim sorum" -> "bu benim
          haritam" -> "iste boyle anlatiliyor" diye gidiyor. */}
      <ul className="offer-questions">
        {SORULAR.map((soru) => (
          <li key={soru}>{soru}</li>
        ))}
      </ul>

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

      <ul className="offer-card__list">
        {INCLUDED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      {/* Örnek rapor, bir dipnot değil.
          Metni görmeden ödeme yapılan bir üründü ve tam örnek yayında duruyor;
          bunu satırın içine gömülü bir bağlantı olarak vermek, ödeme kararını
          kolaylaştıracak tek kanıtı kararın kendisinden uzak tutmaktı. Artık
          satın alma düğmesiyle aynı yerde ve aynı ağırlıkta. */}
      <a className="offer-card__sample" href="/ornek-rapor">
        <span>
          <strong>Tam örnek raporu gör</strong>
          <span className="tiny-copy">
            Gerçek bir raporun tamamı — kısaltılmamış, kilitsiz, kayıt istemez
          </span>
        </span>
        <span aria-hidden="true">→</span>
      </a>

      {/* Güven satırı, düğmenin hemen üstünde.
          Her maddesi doğrulanabilir: fiyat tek seferlik (abonelik altyapısı
          yok), kart bilgisi Shopier'de kalıyor (bu siteye hiç uğramıyor),
          teslimat e-posta. Doğru olmayan hiçbir iddia buraya girmez. */}
      <ul className="offer-trust">
        {GUVEN_MADDELERI.map((madde) => (
          <li key={madde}>{madde}</li>
        ))}
      </ul>

      {config.enabled && checkout ? (
        /* The order is recorded and the buyer is on their way out. The form
           replaces the buy controls rather than sitting under them: leaving a
           live "Detaylı raporu al" button on screen invites a second click,
           and a second click is a second order row for one buyer. */
        <CheckoutForm checkout={checkout} />
      ) : config.enabled && handoffUrl ? (
        <LinkHandoff url={handoffUrl} />
      ) : config.enabled ? (
        <>
          {/* Alan yalnızca Ödeme API'si yolunda çıkıyor: orada imzalı form
              alıcının adresini istiyor. Düz ürün bağlantısında adres Shopier'in
              kendi sayfasında alınıyor ve burada sorulmuyor. */}
          {config.requiresBuyerDetails && !EMAIL_PATTERN.test(payload.email) ? (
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
              className="button button--block"
              type="button"
              onClick={handleBuy}
              disabled={busy || !accepted || nameMissing || emailMissing}
            >
              {busy
                ? "Ödeme sayfası açılıyor…"
                : `${URUN.natal.cta} — ${symbol}${config.price}`}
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
            Ödeme sayfasında yazdığın e-posta adresine gönderilir; başka hiçbir bilgi
            istenmiyor. Kart bilgilerin Astrova&apos;ya hiçbir zaman ulaşmaz. Ödeme onaylanınca
            rapor otomatik hazırlanır — genellikle birkaç dakika, en geç 24 saat içinde.
          </p>

          {/* Odeme yapip sayfayi kapatan alicinin ilk sorusu "simdi ne olacak".
              Cevabi SSS'te ve alt bilgide vardi; kararin verildigi yerde
              yoktu. Kucuk, ama satin almanin geri donusu olan tarafi. */}
          <p className="tiny-copy">
            Siparişini kaybettin mi? <Link href="/raporumu-bul">Raporunu buradan bulabilirsin</Link>
            {" "}— sipariş numaran tarayıcında saklanıyor.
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
