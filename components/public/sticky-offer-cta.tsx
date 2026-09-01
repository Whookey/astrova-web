"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics/track";
import { CURRENCY_SYMBOL } from "./checkout-handoff";

// Telefonda teklife giden ince şerit.
//
// Ücretsiz sonuç uzun: çark, on iki satırlık tablo, dört bölümlük okuma, ev
// yerleşimleri. Telefonda bu beş ekran sürüyor ve teklif kartı en altta. Sonucu
// okuyup sayfayı kapatan biri ürünün var olduğunu hiç görmemiş oluyordu —
// sayfanın en üstündeki fiyat şeridi ise okumaya başlar başlamaz yukarıda
// kalıyor.
//
// Bu şerit o boşluğu kapatıyor ve bilerek dar tutuluyor:
//
//   · Yalnızca teklif kartı EKRANIN ALTINDA kaldığı sürece görünüyor. Karta
//     ulaşıldığı anda kayboluyor — iki tane satın alma düğmesi aynı anda
//     görünmüyor.
//   · Kartı geçip aşağı inen kişiye geri gelmiyor. Teklifi görmüş birini
//     kovalayan bir çubuk, §20'nin "agresif popup gibi görünmesin" dediği şeyin
//     ta kendisi olurdu.
//   · Masaüstünde hiç çizilmiyor (CSS). Orada teklif zaten görüş alanına
//     giriyor ve ekranın altını kaplayan bir çubuğun karşılığı yok.
//
// Satmıyor: ürünün adını ve fiyatını söylüyor, kararı kartın kendisi istiyor.

type Props = {
  /** Teklif kartının id'si — şerit onun görünürlüğünü izliyor. */
  targetId: string;
  label: string;
  price: string;
  currency: string;
  /** Ölçümde hangi ürün: "natal" | "synastry". */
  calculator: string;
};

export function StickyOfferCta({ targetId, label, price, currency, calculator }: Readonly<Props>) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;

    // Görünürlüğün kendisi yetmiyor: kartın ekranın üstünde mi altında mı
    // kaldığını ayırt etmek gerekiyor. `boundingClientRect.top` pozitifse kart
    // aşağıda, yani ziyaretçi henüz oraya inmemiş demektir.
    const izleyici = new IntersectionObserver(
      ([giris]) => setVisible(!giris.isIntersecting && giris.boundingClientRect.top > 0),
      { threshold: 0 },
    );
    izleyici.observe(target);
    return () => izleyici.disconnect();
  }, [targetId]);

  if (!visible) return null;

  const symbol = CURRENCY_SYMBOL[currency] ?? currency;

  return (
    <div className="sticky-cta" role="complementary" aria-label="Kişiye özel analiz teklifi">
      <a
        className="sticky-cta__inner"
        href={`#${targetId}`}
        onClick={() => track("premium_cta_clicked", { calculator, placement: "sticky" })}
      >
        <span className="sticky-cta__text">
          <strong>{label}</strong>
          <span className="sticky-cta__note">Tek seferlik · PDF e-postana</span>
        </span>
        <span className="sticky-cta__price">
          {symbol}
          {price}
          <span aria-hidden="true"> →</span>
        </span>
      </a>
    </div>
  );
}
