"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics/track";
import { ContractConsent, CURRENCY_SYMBOL } from "./checkout-handoff";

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
//     kovalayan bir çubuk, "agresif popup gibi görünmesin" dediğimiz şeyin
//     ta kendisi olurdu.
//   · Masaüstünde hiç çizilmiyor (CSS). Orada teklif zaten görüş alanına
//     giriyor ve ekranın altını kaplayan bir çubuğun karşılığı yok.
//
// `satinAl` verildiğinde şerit artık aşağı inen bir bağlantı değil, ödemeyi
// başlatan düğme. Telefonda en çok dokunulan öğe bu ve karar vermiş bir alıcıyı
// beş ekran aşağı yollamanın karşılığı yok. Sözleşme onayı kalkmıyor: onay
// verilmemişse ilk dokunuş kutuyu şeridin içinde açıyor, ikincisi ödemeye
// gidiyor. Onay yukarıdaki kutuda zaten verilmişse tek dokunuş yetiyor.
//
// `satinAl` verilmediğinde (ilişki raporu — orada imzalı form iki isim
// istiyor ve şeride sığmaz) eski davranış aynen duruyor.

type Props = {
  /** Teklif kartının id'si — şerit onun görünürlüğünü izliyor. */
  targetId: string;
  label: string;
  price: string;
  currency: string;
  /** Ölçümde hangi ürün: "natal" | "synastry". */
  calculator: string;
  /** Ödemeyi doğrudan başlatan çağrı. Yoksa şerit karta inen bağlantı olur. */
  satinAl?: () => void;
  busy?: boolean;
  accepted?: boolean;
  onAccepted?: (next: boolean) => void;
  /** Onay kutusunun kendine dikkat çekmesi için: her denemede artıyor. */
  uyariSayaci?: number;
  onUyari?: () => void;
};

export function StickyOfferCta({
  targetId,
  label,
  price,
  currency,
  calculator,
  satinAl,
  busy = false,
  accepted = false,
  onAccepted,
  uyariSayaci = 0,
  onUyari,
}: Readonly<Props>) {
  const [visible, setVisible] = useState(false);
  // Onay kutusu şeridin içinde açıldı mı. Şerit normalde tek satır; kutuyu
  // baştan göstermek ekranın altında kalıcı olarak üç satır yer kaplardı.
  const [onayAcik, setOnayAcik] = useState(false);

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
  const hizli = typeof satinAl === "function";

  function handleClick() {
    track("premium_cta_clicked", { calculator, placement: "sticky" });
    if (!hizli) return;
    if (!accepted) {
      // İlk dokunuşta kutu açılıyor: kutunun belirmesi zaten yeterli bir
      // işaret, üstüne bir de kırmızı uyarı basmak henüz bir şey yapmamış
      // alıcıyı azarlamak olurdu. İkinci dokunuşta kutu kendine dikkat
      // çekiyor — o noktada alıcı kutuyu görmüş ve yine de basmış demektir.
      if (onayAcik) onUyari?.();
      else setOnayAcik(true);
      return;
    }
    satinAl?.();
  }

  const govde = (
    <>
      <span className="sticky-cta__text">
        <strong>{label}</strong>
        <span className="sticky-cta__note">
          {hizli && !accepted ? "Onayla ve öde" : "Tek seferlik · PDF e-postana"}
        </span>
      </span>
      <span className="sticky-cta__price">
        {symbol}
        {price}
        <span aria-hidden="true"> →</span>
      </span>
    </>
  );

  return (
    <div className="sticky-cta" role="complementary" aria-label="Kişiye özel analiz teklifi">
      {hizli && onayAcik && !accepted ? (
        <div className="sticky-cta__consent">
          <ContractConsent
            accepted={accepted}
            uyariSayaci={uyariSayaci}
            onChange={(next) => onAccepted?.(next)}
          />
        </div>
      ) : null}

      {hizli ? (
        <button className="sticky-cta__inner" type="button" onClick={handleClick} disabled={busy}>
          {busy ? (
            <span className="sticky-cta__text">
              <strong>Ödeme sayfası açılıyor…</strong>
            </span>
          ) : (
            govde
          )}
        </button>
      ) : (
        <a className="sticky-cta__inner" href={`#${targetId}`} onClick={handleClick}>
          {govde}
        </a>
      )}
    </div>
  );
}
