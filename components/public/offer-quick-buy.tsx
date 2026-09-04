"use client";

import { ContractConsent, CheckoutForm, CURRENCY_SYMBOL, LinkHandoff } from "./checkout-handoff";
import { URUN } from "@/lib/content/urun";
import type { SatinAlmaDurumu } from "./use-satin-alma";
import type { PaidReportConfig } from "./natal-report-offer";

// Sonucun başındaki hızlı satın alma kutusu.
//
// Önce aşağıdaki teklif kartına inen bir bağlantıydı ve karar vermiş bir alıcı
// için yol şuydu: şeride bas, beş ekran aşağı in, kartı oku, kutuyu işaretle,
// satın al. Kararını çoktan vermiş birine ödetilen dört adım.
//
// Şimdi ödeme buradan başlıyor: işaretle, bas, ödeme sayfası. Sözleşme onayı
// kalkmıyor ve kalkamaz — mesafeli satışta ödeme başlamadan önce olumlu bir
// irade beyanı gerekiyor ve ön işaretli kutu bu beyan sayılmıyor. O yüzden
// kutu görünür, boş ve düğmenin üstünde duruyor: mevzuatın istediği sıra da bu.
//
// Aşağıdaki tam kart yerinde kalıyor ve kalkmamalı. İkisi farklı kişiye
// hizmet ediyor: burası kararını vermiş olana, oradaki kart ise kişiselleştirilmiş
// kancaları, örnek raporu ve içindekiler listesiyle henüz karar vermemiş olana.
//
// Ödeme API'si yolunda (SHOPIER_API_KEY tanımlıysa) imzalı form alıcının adını
// ve adresini istiyor; iki alanı bu kutuya sığdırmak onu ikinci bir forma
// çevirirdi. O yapılandırmada kutu eski haline, yani aşağıya inen bağlantıya
// dönüyor — alanlar orada zaten var.

type Props = {
  config: PaidReportConfig;
  /** Sipariş gövdesi: ekrandaki haritanın kendisi. */
  payload: Record<string, unknown>;
  /** Hızlı satın alma mümkün değilken inilecek kart. */
  targetId: string;
  accepted: boolean;
  onAccepted: (next: boolean) => void;
  /**
   * Sipariş durumu, sayfa seviyesinde tutuluyor: aynı satın almayı telefondaki
   * sabit şerit de başlatabiliyor ve ikisi tek bir siparişin iki düğmesi.
   * Ayrı durumlar tutsalardı biri "ödeme açılıyor" derken diğeri hâlâ
   * tıklanabilir kalır, tek alıcı için iki sipariş satırı doğardı.
   */
  durum: SatinAlmaDurumu;
};

export function OfferQuickBuy({
  config,
  payload,
  targetId,
  accepted,
  onAccepted,
  durum,
}: Readonly<Props>) {
  const symbol = CURRENCY_SYMBOL[config.currency] ?? config.currency;
  const fiyat = `${symbol}${config.price}`;

  // Alıcının adı ve adresi gerekiyorsa hızlı yol yok: alanlar aşağıdaki
  // kartta. Şerit eski işini görüyor.
  if (config.requiresBuyerDetails) {
    return (
      <a className="offer-strip" href={`#${targetId}`}>
        <span className="offer-strip__text">
          <strong>{URUN.natal.ad}</strong>
          <span className="tiny-copy">Tek seferlik ödeme · PDF olarak e-postana</span>
        </span>
        <span className="offer-strip__cta">
          {fiyat}
          <span aria-hidden="true"> →</span>
        </span>
      </a>
    );
  }

  return (
    <section className="quick-buy" aria-label={`${URUN.natal.ad} — hızlı satın alma`}>
      <div className="quick-buy__head">
        <span className="quick-buy__text">
          <strong>{URUN.natal.ad}</strong>
          <span className="tiny-copy">Tek seferlik ödeme · PDF olarak e-postana</span>
        </span>
        <span className="quick-buy__price">{fiyat}</span>
      </div>

      {durum.checkout ? (
        <CheckoutForm checkout={durum.checkout} />
      ) : durum.handoffUrl ? (
        <LinkHandoff url={durum.handoffUrl} yeniSekme={durum.yeniSekme} />
      ) : (
        <>
          <ContractConsent
            accepted={accepted}
            onChange={onAccepted}
            uyariSayaci={durum.uyariSayaci}
          />

          {/* `disabled` değil, `aria-disabled`.
              Görünüş aynı — sönük, geçirmiyor — ama devre dışı bir düğme hiç
              tıklama olayı üretmiyor: alıcı basıyor, hiçbir şey olmuyor ve
              neden olmadığını öğrenemiyor. Böyle kalınca basış onay kutusunu
              kırmızıya çeviriyor, bir kez sallıyor ve odağı oraya taşıyor. */}
          <button
            className={`button button--block${durum.busy || !accepted ? " button--kapali" : ""}`}
            type="button"
            aria-disabled={durum.busy || !accepted}
            onClick={() => {
              if (durum.busy) return;
              if (!accepted) {
                durum.uyar("Devam etmek için mesafeli satış sözleşmesini onaylaman gerekiyor.");
                return;
              }
              void durum.satinAl("strip", payload);
            }}
          >
            {durum.busy ? "Ödeme sayfası açılıyor…" : `${URUN.natal.cta} — ${fiyat}`}
          </button>

          {durum.error ? (
            <p className="message--error" role="alert">
              {durum.error}
            </p>
          ) : null}

          {/* Karar vermemiş olan için aşağıya inen tek satır. Düğme değil:
              bu kutunun istediği tek eylem satın almak. */}
          <p className="tiny-copy quick-buy__more">
            <a href={`#${targetId}`}>Raporda tam olarak ne var?</a> ·{" "}
            <a href="/ornek-rapor">Örneğin tamamını oku</a>
          </p>
        </>
      )}
    </section>
  );
}
