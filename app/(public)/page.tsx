import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { NatalChartForm } from "@/components/public/natal-chart-form";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  publicSiteUrl,
  shopierPaymentApiEnabled,
} from "@/lib/config/env";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Ana sayfa artik toplulugun akisi degil, urunun kendisi.
//
// Hero'da anlatip forma link vermek yerine form dogrudan burada: ziyaretcinin
// ilk ekranda yapabilecegi tek anlamli sey haritasini hesaplamak ve ucretsiz
// sonucu gormek. Satis o sonucun altinda, kisi kendi haritasini gordukten
// sonra aciliyor -- once deger, sonra teklif.
//
// /dogum-haritasi ayri duruyor ve kalmali: o sayfa "dogum haritasi hesaplama"
// aramasinin indigi yer ve kendi anlatimi, SSS'i, nasil okunur bolumu var.
// Bu sayfa markanin ve urunun girisi; ikisi ayni metni tekrarlamiyor.

export const metadata = withPublicMetadata({
  pathname: "/",
  title: "Astrova — Doğum haritanı ücretsiz çıkar",
  description:
    "Doğum tarihini, saatini ve şehrini gir; gezegenlerinin burç ve ev yerleşimlerini, yükselen burcunu ve element dengeni ücretsiz gör. Haritanın tamamını yorumlayan detaylı rapor PDF olarak e-postana gelir.",
});

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

const ARACLAR = [
  {
    href: "/yukselen-burc-hesaplama",
    baslik: "Yükselen burç",
    metin: "Doğum saatine göre dışarıya nasıl göründüğün.",
  },
  {
    href: "/burc-hesaplama",
    baslik: "Burç hesaplama",
    metin: "Doğum tarihinden güneş burcun ve tarih aralıkları.",
  },
  {
    href: "/compatibility",
    baslik: "Burç uyumu",
    metin: "İki burcun aşk, iletişim ve uzun vade uyumu.",
  },
  {
    href: "/horoscope",
    baslik: "Günlük yorumlar",
    metin: "On iki burç için her gün yenilenen yorum.",
  },
  {
    href: "/zodiac",
    baslik: "Burç rehberi",
    metin: "Her burcun karakteri, elementi ve yönetici gezegeni.",
  },
  {
    href: "/glossary",
    baslik: "Astroloji sözlüğü",
    metin: "Ev, açı, transit — terimlerin sade karşılıkları.",
  },
];

export default function HomePage() {
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? natalReportCurrency;

  return (
    <div className="page-stack">
      {/* İlk ekran tek bir şey söylüyor ve altında tek bir şey var: form.
          Başlık, ziyaretçinin sitede zaten bildiği tek şeyle (burcu) kendi
          haritası arasındaki farkı bir cümlede kuruyor — üç satırlık bir
          astroloji anlatımı okutmadan. */}
      <header className="hero-card page-stack home-hero">
        <span className="eyebrow">Kişiye özel astroloji</span>
        <h1 className="page-title home-hero__title">Burcun genel. Haritan sana özel.</h1>
        <p className="page-copy home-hero__lede">
          Doğum tarihini, saatini ve doğduğun şehri gir. Doğum haritanı ücretsiz çıkar —
          gezegenlerin hangi burçta, yükselenin ne, hepsi aşağıda.
        </p>
        <ul className="home-hero__points">
          <li>Ücretsiz ve eksiksiz — kesilmiş bölüm yok</li>
          <li>Üyelik yok, e-posta zorunlu değil</li>
          <li>Sonuç birkaç saniyede ekranda</li>
        </ul>
      </header>

      <NatalChartForm
        paidReport={{
          enabled: natalReportEnabled,
          price: natalReportPrice,
          currency: natalReportCurrency,
          requiresBuyerDetails: shopierPaymentApiEnabled,
        }}
      />

      <section className="pub-section">
        <h2 className="section-title">Ücretsiz olan ne, ücretli olan ne?</h2>
        <p className="pub-section__copy">
          Hesaplamanın tamamı ücretsiz. Ücretli olan hesaplama değil, yorum: haritandaki
          yerleşimlerin ne anlattığını uzun uzun yazan, sana özel hazırlanan rapor.
        </p>
        <div className="split-cards">
          <div className="card split-cards__item">
            <span className="eyebrow">Ücretsiz</span>
            <h3 className="split-cards__title">Haritanın kendisi</h3>
            <ul className="offer-card__list">
              <li>On gezegenin burcu ve evi</li>
              <li>Yükselen burç ve tepe noktası</li>
              <li>Gezegenler arası açılar</li>
              <li>Element ve nitelik dengesi</li>
            </ul>
          </div>
          <div className="card split-cards__item split-cards__item--paid">
            <span className="eyebrow">Detaylı rapor · {symbol}{natalReportPrice}</span>
            <h3 className="split-cards__title">Haritanın ne anlattığı</h3>
            <ul className="offer-card__list">
              <li>Her gezegen için burç, ev ve açı yorumu</li>
              <li>Kariyer ve görünürlük okuması</li>
              <li>En sıkı açıların ne anlama geldiği</li>
              <li>PDF olarak e-postana, tek seferlik ödeme</li>
            </ul>
          </div>
        </div>
        <p className="tiny-copy">
          Astroloji bir yorum alanıdır; kesin öngörü ya da uzman tavsiyesi yerine geçmez.
        </p>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Diğer araçlar ve rehberler</h2>
        <div className="tool-grid">
          {ARACLAR.map((arac) => (
            <Link key={arac.href} className="card tool-grid__item" href={arac.href}>
              <span className="tool-grid__title">{arac.baslik}</span>
              <span className="tool-grid__text">{arac.metin}</span>
            </Link>
          ))}
        </div>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${publicSiteUrl}/#organization`,
              name: "Astrova",
              url: publicSiteUrl,
            },
            {
              "@type": "WebSite",
              "@id": `${publicSiteUrl}/#website`,
              url: publicSiteUrl,
              name: "Astrova",
              inLanguage: "tr-TR",
              publisher: { "@id": `${publicSiteUrl}/#organization` },
            },
          ],
        }}
      />
    </div>
  );
}
