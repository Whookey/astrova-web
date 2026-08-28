"use client";

import { useState } from "react";
import { track } from "@/lib/analytics/track";
import {
  CheckoutForm,
  ContractConsent,
  CURRENCY_SYMBOL,
  EMAIL_PATTERN,
  LinkHandoff,
  type Checkout,
} from "./checkout-handoff";

// İlişki raporunun satış kartı.
//
// Doğum haritası kartıyla aynı yerleşim mantığı: kart, ziyaretçi iki haritanın
// hesaplanmış karşılaştırmasını çoktan gördükten sonra çıkıyor. Ücretsiz kısım
// eksiksiz — puan, açı listesi, kimin gezegeninin kimin evine düştüğü — ve
// satılan şey o listenin ne anlama geldiği.
//
// Buradaki tek yapısal fark isim alanları: rapor iki kişiyi ancak isimle
// ayırabiliyor ve doğrulayıcı da sahipliği isimden okuyor, o yüzden ikisi de
// ödeme yolundan bağımsız olarak zorunlu.

export type SynastryOfferConfig = {
  enabled: boolean;
  price: string;
  currency: string;
  requiresBuyerDetails: boolean;
};

export type SynastryOfferPayload = {
  email: string;
  birthDate: string;
  birthTime: string;
  cityName: string;
  hasBirthTime: boolean;
  partnerBirthDate: string;
  partnerBirthTime: string;
  partnerCityName: string;
  partnerHasBirthTime: boolean;
};

type Props = {
  config: SynastryOfferConfig;
  payload: SynastryOfferPayload;
};

const INCLUDED = [
  "İki haritanın arasındaki tüm açılar tek tek: hangisi ne yapıyor, günlük hayatta nasıl görünüyor",
  "Duygusal ihtiyaçlar — kim neyle güvende hissediyor, nerede birbirinizi ıskalıyorsunuz",
  "Çekim: Venüs ve Mars yerleşimlerinden, neyle besleniyor ve neyle sönüyor",
  "İletişim biçimi ve tartışmanın nasıl büyüdüğü",
  "Sürtünme bölümü — yumuşatılmadan, ama her biri ne yapılabileceğiyle birlikte",
  "Uzun vade: bu bağı ne kalıcı kılar, ne yorar",
  "PDF olarak e-postana — ödeme onayından sonra genellikle birkaç dakika içinde",
];

function isDistinct(a: string, b: string) {
  const left = a.trim().toLocaleLowerCase("tr");
  const right = b.trim().toLocaleLowerCase("tr");
  if (left.length < 2 || right.length < 2) return false;
  return left !== right && !left.includes(right) && !right.includes(left);
}

export function SynastryReportOffer({ config, payload }: Props) {
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [accepted, setAccepted] = useState(false);

  const symbol = CURRENCY_SYMBOL[config.currency] ?? config.currency;
  const needsEmail = !EMAIL_PATTERN.test(payload.email);
  const email = needsEmail ? emailInput.trim().toLowerCase() : payload.email;
  const emailMissing = !EMAIL_PATTERN.test(email);
  const namesMissing = !isDistinct(buyerName, partnerName);

  async function handleBuy() {
    if (!accepted) {
      setError("Devam etmek için mesafeli satış sözleşmesini onaylaman gerekiyor.");
      return;
    }
    if (emailMissing) {
      setError("Raporunuz buraya gönderilecek — geçerli bir e-posta adresi gir.");
      return;
    }
    if (namesMissing) {
      setError(
        "İki kişiye birbirinden farklı isim gir. Rapor her cümlede kimden söz ettiğini " +
          "yazmak zorunda; aynı isim iki harita anlamına gelmiyor.",
      );
      return;
    }

    setBusy(true);
    setError(null);

    track("checkout_clicked", {
      calculator: "synastry",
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
          product: "synastry",
          email,
          buyerName: buyerName.trim(),
          partnerName: partnerName.trim(),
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

      setReference(data.data?.referenceCode ?? null);

      if (nextCheckout?.action && nextCheckout.fields) {
        setCheckout({ action: nextCheckout.action, fields: nextCheckout.fields });
        return;
      }

      setHandoffUrl(checkoutUrl as string);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
      setBusy(false);
    }
  }

  return (
    <section className="card offer-card">
      <div className="offer-card__head">
        <div>
          <span className="eyebrow">İlişki raporu</span>
          <h2 className="section-title">İki haritanın tam karşılaştırması</h2>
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
        Yukarıdaki hesap aranızdaki açıları ve puanı veriyor. İlişki raporu bu açıların ne
        anlama geldiğini anlatıyor: hangi ihtiyaç karşılanıyor, hangisi karşılanmıyor, tekrar
        eden tartışmanın haritadaki karşılığı ne. İki kişiye özel yazılır, şablon değildir.
      </p>

      <p className="tiny-copy">
        Nasıl bir metin olduğunu önce görmek istersen{" "}
        <a href="/ornek-rapor">yayınladığımız örnek rapora</a> bakabilirsin — doğum haritası
        raporu ama dil ve derinlik aynı.
      </p>

      <ul className="offer-card__list">
        {INCLUDED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      {config.enabled && checkout ? (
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
          <div className="offer-card__fields">
            <div className="field">
              <label htmlFor="synastry-buyer-name">Senin adın</label>
              <input
                id="synastry-buyer-name"
                type="text"
                autoComplete="given-name"
                value={buyerName}
                maxLength={80}
                placeholder="Ayşe"
                onChange={(event) => {
                  setBuyerName(event.target.value);
                  setError(null);
                }}
              />
              <span className="tiny-copy">Raporda birinci haritanın sahibi olarak geçersin.</span>
            </div>

            <div className="field">
              <label htmlFor="synastry-partner-name">Diğer kişinin adı</label>
              <input
                id="synastry-partner-name"
                type="text"
                value={partnerName}
                maxLength={80}
                placeholder="Mehmet"
                onChange={(event) => {
                  setPartnerName(event.target.value);
                  setError(null);
                }}
              />
              <span className="tiny-copy">
                Rapor her cümlede kimden söz ettiğini yazıyor, o yüzden iki farklı isim gerekli.
              </span>
            </div>
          </div>

          {needsEmail ? (
            <div className="offer-card__fields">
              <div className="field">
                <label htmlFor="synastry-offer-email">E-posta adresin</label>
                <input
                  id="synastry-offer-email"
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
                  Raporunuz PDF olarak buraya gelecek. Ödemeyi de bu adresle yaparsan siparişin
                  kendiliğinden eşleşir.
                </span>
              </div>
            </div>
          ) : null}

          {config.requiresBuyerDetails ? (
            <div className="offer-card__fields">
              <div className="field">
                <label htmlFor="synastry-buyer-phone">Telefon (isteğe bağlı)</label>
                <input
                  id="synastry-buyer-phone"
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
              disabled={busy || !accepted || namesMissing || emailMissing}
            >
              {busy ? "Ödeme sayfasına gidiliyor…" : "İlişki raporunu al"}
            </button>
          </div>

          {error ? (
            <p className="message--error" role="alert">
              {error}
            </p>
          ) : null}

          <p className="tiny-copy">
            Ödeme güvenli ödeme sağlayıcısı üzerinden alınır; kart bilgilerin Astrova&apos;ya
            hiçbir zaman ulaşmaz. Ödemen onaylanınca rapor otomatik hazırlanır; genellikle
            birkaç dakika, en geç 24 saat içinde e-postana PDF olarak gelir. Fiziksel kargo
            yoktur.
          </p>
        </>
      ) : (
        <p className="message" role="status">
          İlişki raporu <strong>çok yakında</strong> satışa çıkıyor. Yukarıdaki hesap ve açı
          listesi şimdiden ücretsiz; satış başladığında haber vermemizi istersen aşağıdaki
          listeye katılabilirsin.
        </p>
      )}
    </section>
  );
}
