"use client";

import { useState } from "react";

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
  "PDF olarak e-postana, 24 saat içinde",
];

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

export function NatalReportOffer({ config, payload }: Props) {
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const symbol = CURRENCY_SYMBOL[config.currency] ?? config.currency;

  async function handleBuy() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/natal/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        success?: boolean;
        data?: { referenceCode?: string; checkoutUrl?: string };
        error?: { message?: string };
      };

      if (!response.ok || !data.success || !data.data?.checkoutUrl) {
        setError(data.error?.message ?? "Sipariş başlatılamadı. Birazdan tekrar dene.");
        setBusy(false);
        return;
      }

      // Shown before the redirect so the code survives it: providers that do
      // not echo custom fields need the buyer to paste it into the order note.
      setReference(data.data.referenceCode ?? null);
      window.location.href = data.data.checkoutUrl;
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

      <ul className="offer-card__list">
        {INCLUDED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      {config.enabled ? (
        <>
          <div className="button-row">
            <button className="button" type="button" onClick={handleBuy} disabled={busy}>
              {busy ? "Yönlendiriliyor…" : "Detaylı raporu al"}
            </button>
          </div>

          {reference ? (
            <p className="message--success" role="status">
              Sipariş referansın: <strong>{reference}</strong> — ödeme sayfasında not alanına
              yazarsan raporunu daha hızlı eşleştiririz.
            </p>
          ) : null}

          {error ? (
            <p className="message--error" role="alert">
              {error}
            </p>
          ) : null}

          <p className="tiny-copy">
            Ödeme güvenli ödeme sağlayıcısı üzerinden alınır; kart bilgilerin Astrova&apos;ya
            hiçbir zaman ulaşmaz. Rapor 24 saat içinde e-postana PDF olarak gelir. Fiziksel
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
