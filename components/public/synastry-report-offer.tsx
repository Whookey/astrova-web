"use client";

import { useState } from "react";
import Link from "next/link";
import { GUVEN_MADDELERI, URUN } from "@/lib/content/urun";
import {
  CheckoutForm,
  ContractConsent,
  CURRENCY_SYMBOL,
  EMAIL_PATTERN,
  LinkHandoff,
} from "./checkout-handoff";
import { useSatinAlma } from "./use-satin-alma";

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
  /** Bkz. PaidReportConfig.teslimatSozu — aynı gerekçe, aynı kaynak. */
  teslimatSozu: string;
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

// Ciftin gercekten sordugu seyler. Astrolojik basliklar ("Venus-Mars aci
// yorumu") icindekiler listesinde duruyor; karar bu sorularda veriliyor.
const SORULAR = [
  "Neden hep aynı konuda tartışıyoruz?",
  "Aramızdaki çekim neyle besleniyor, neyle sönüyor?",
  "Birbirimize güvende hissettiriyor muyuz?",
  "Bu ilişki uzun vadede neyle yoruluyor?",
];

const INCLUDED = [
  "Aranızdaki açılar tek tek: hangisi ne yapıyor, günlük hayatta nasıl görünüyor",
  "Duygusal ihtiyaçlar — kim neyle güvende hissediyor, nerede birbirinizi ıskalıyorsunuz",
  "Çekim: Venüs ve Mars yerleşimlerinden, neyle besleniyor ve neyle sönüyor",
  "İletişim biçimi ve tartışmanın nasıl büyüdüğü",
  "Sürtünme bölümü — yumuşatılmadan, ama her biri ne yapılabileceğiyle birlikte",
  "Uzun vade: bu bağı ne kalıcı kılar, ne yorar",
];

function isDistinct(a: string, b: string) {
  const left = a.trim().toLocaleLowerCase("tr");
  const right = b.trim().toLocaleLowerCase("tr");
  if (left.length < 2 || right.length < 2) return false;
  return left !== right && !left.includes(right) && !right.includes(left);
}

export function SynastryReportOffer({ config, payload }: Props) {
  // Sipariş oluşturma ve ödeme sayfasına devir, doğum haritasıyla ortak
  // kancada. İki kopya vardı ve birinde düzeltilen bir kenar durum diğerinde
  // durmaya devam ediyordu.
  const { busy, error, setError, uyariSayaci, uyar, checkout, handoffUrl, yeniSekme, satinAl } =
    useSatinAlma({
      urun: "synastry",
      fiyat: config.price,
      currency: config.currency,
    });
  const [buyerName, setBuyerName] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [accepted, setAccepted] = useState(false);

  const symbol = CURRENCY_SYMBOL[config.currency] ?? config.currency;
  // Adres artık burada sorulmuyor; sağlayıcının ödeme sayfasında bir kez
  // yazılıyor ve siparişe ödeme bildirimiyle geçiyor. Tek istisna Ödeme API'si:
  // imzalı form alıcının adresini istiyor.
  const needsEmail = config.requiresBuyerDetails && !EMAIL_PATTERN.test(payload.email);
  const email = EMAIL_PATTERN.test(payload.email)
    ? payload.email
    : emailInput.trim().toLowerCase();
  const emailMissing = config.requiresBuyerDetails && !EMAIL_PATTERN.test(email);
  const namesMissing = !isDistinct(buyerName, partnerName);

  async function handleBuy() {
    if (busy) return;
    if (!accepted) {
      uyar("Devam etmek için mesafeli satış sözleşmesini onaylaman gerekiyor.");
      return;
    }
    if (emailMissing) {
      uyar("Raporunuz buraya gönderilecek — geçerli bir e-posta adresi gir.");
      return;
    }
    if (namesMissing) {
      uyar(
        "İki kişiye birbirinden farklı isim gir. Rapor her cümlede kimden söz ettiğini " +
          "yazmak zorunda; aynı isim iki harita anlamına gelmiyor.",
      );
      return;
    }

    await satinAl("offer", {
      ...payload,
      product: "synastry",
      email,
      buyerName: buyerName.trim(),
      partnerName: partnerName.trim(),
    });
  }

  return (
    <section className="card offer-card" id="iliski-teklif">
      <div className="offer-card__head">
        <div>
          <span className="eyebrow">Kişiye özel</span>
          <h2 className="section-title">{URUN.sinastri.ad}</h2>
          <p className="offer-card__sub">{URUN.sinastri.ozet}</p>
        </div>
        <p className="offer-card__price">
          <strong>
            {symbol}
            {config.price}
          </strong>
          <span className="tiny-copy">tek seferlik</span>
        </p>
      </div>

      <ul className="offer-questions">
        {SORULAR.map((soru) => (
          <li key={soru}>{soru}</li>
        ))}
      </ul>

      <p className="page-copy">
        Yukarıdaki hesap aranızdaki açıları ve puanı veriyor. Analiz bu açıların ne anlama
        geldiğini anlatıyor: hangi ihtiyaç karşılanıyor, hangisi karşılanmıyor, tekrar eden
        tartışmanın haritadaki karşılığı ne. İki kişiye özel yazılır, şablon değildir.
      </p>

      <ul className="offer-card__list">
        {INCLUDED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      {/* Doğum haritası kartındaki ile aynı gerekçe: metni görmeden ödeme
          yapılmasın. Yayındaki örnek doğum haritası raporu — bunu söylemek
          gerekiyor, aksi halde ilişki raporu örneği sanılır. */}
      <a className="offer-card__sample" href="/ornek-rapor">
        <span>
          <strong>Örnek raporu gör</strong>
          <span className="tiny-copy">
            Doğum haritası raporu; dil, uzunluk ve derinlik aynı
          </span>
        </span>
        <span aria-hidden="true">→</span>
      </a>

      <ul className="offer-trust">
        {GUVEN_MADDELERI.map((madde) => (
          <li key={madde}>{madde}</li>
        ))}
      </ul>

      {config.enabled && checkout ? (
        <CheckoutForm checkout={checkout} />
      ) : config.enabled && handoffUrl ? (
        <LinkHandoff url={handoffUrl} yeniSekme={yeniSekme} />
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

          {/* Telefon alanı kaldırıldı: isteğe bağlıydı, hiçbir yerde
              kullanılmıyordu ve ödeme yolundaki her alan bir vazgeçme
              ihtimali. */}

          <ContractConsent
            accepted={accepted}
            uyariSayaci={uyariSayaci}
            onChange={(next) => {
              setAccepted(next);
              if (next) setError(null);
            }}
          />

          <div className="button-row">
            <button
              className={`button button--block${
                busy || !accepted || namesMissing || emailMissing ? " button--kapali" : ""
              }`}
              type="button"
              onClick={handleBuy}
              aria-disabled={busy || !accepted || namesMissing || emailMissing}
            >
              {busy
                ? "Ödeme sayfasına gidiliyor…"
                : `${URUN.sinastri.cta} — ${symbol}${config.price}`}
            </button>
          </div>

          {error ? (
            <p className="message--error" role="alert">
              {error}
            </p>
          ) : null}

          <p className="tiny-copy">
            Ödeme sayfasında yazdığın e-posta adresine gönderilir. Ödemen alındıktan sonra
            analiziniz hazırlanır — {config.teslimatSozu}. Dijital ürün; fiziksel kargo
            yoktur.
          </p>

          <p className="tiny-copy">
            Siparişini kaybettin mi? <Link href="/raporumu-bul">Raporunu buradan bulabilirsin</Link>
            {" "}— sipariş numaran tarayıcında saklanıyor.
          </p>
        </>
      ) : (
        <p className="message" role="status">
          İlişki analizi <strong>çok yakında</strong> satışa çıkıyor. Yukarıdaki hesap ve açı
          listesi şimdiden ücretsiz; satış başladığında haber vermemizi istersen aşağıdaki
          listeye katılabilirsin.
        </p>
      )}
    </section>
  );
}
