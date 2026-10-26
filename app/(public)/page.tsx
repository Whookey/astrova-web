import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { NatalChartForm } from "@/components/public/natal-chart-form";
import { DmTeklifi } from "@/components/public/dm-teklifi";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  publicSiteUrl,
  shopierPaymentApiEnabled,
  teslimatSozu,
} from "@/lib/config/env";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Ana sayfa artik toplulugun akisi degil, urunun kendisi.
//
// Ilk ekranda tek bir is var: baslik, tek satirlik karsilik ve formun kendisi.
// Formun altinda yalnizca uc adimlik "nasil calisir" ve Instagram'dan mesaj
// kartı var. Satis mesajdan yapiliyor; kartla satin alma sonuc ekraninda,
// acilinca gorunen ikinci yol olarak duruyor.
//
// /dogum-haritasi ayri duruyor ve kalmali: o sayfa "dogum haritasi hesaplama"
// aramasinin indigi yer ve kendi anlatimi, SSS'i, nasil okunur bolumu var.

export const metadata = withPublicMetadata({
  pathname: "/",
  title: "Astrova — Doğum haritanı ücretsiz gör",
  description:
    "Doğum tarihini, saatini ve şehrini gir; gezegenlerinin burç ve ev yerleşimlerini, yükselen burcunu ve element dengeni ücretsiz gör. Haritanın sana ne anlattığını öğrenmek için Instagram'dan bize yaz.",
  // Ana sayfa bir makale degil. Varsayilan "article" kalirsa paylasim
  // onizlemesi sayfayi yayin tarihi olan bir yaziymis gibi tanitiyor.
  ogType: "website",
});

export default function HomePage() {
  return (
    <div className="page-stack">
      {/* İlk ekranda tek iş: doğum bilgisini seçip haritayı görmek. */}
      <header className="hero-card page-stack home-hero">
        <span className="eyebrow">Ücretsiz doğum haritası</span>
        <h1 className="page-title home-hero__title">Doğum haritanı hemen gör</h1>
        <p className="page-copy home-hero__lede">
          Doğum gününü, saatini ve şehrini seç. Haritan birkaç saniyede ekranda.
        </p>
      </header>

      <NatalChartForm
        submitLabel="Haritamı Göster"
        paidReport={{
          enabled: natalReportEnabled,
          price: natalReportPrice,
          currency: natalReportCurrency,
          requiresBuyerDetails: shopierPaymentApiEnabled,
          teslimatSozu,
        }}
      />

      {/* Harita hesaplandığı anda bu bölüm kapanıyor (CSS): sonuç ekranının
          kendi mesaj kartı var. Ekim 2026'ya kadar burada ücretsiz/ücretli
          karşılaştırması, ilişki ürünü ve keşif listesi duruyordu; Reels'ten
          gelen ziyaretçi ne seçmesi gerektiğini anlamadan çıkıyordu. */}
      <div className="home-below page-stack">
        <section className="pub-section">
          <h2 className="section-title">Nasıl çalışır?</h2>
          <ol className="nasil-adimlar">
            <li>Doğum gününü, saatini ve şehrini seç.</li>
            <li>
              <strong>Haritamı Göster</strong>&apos;e bas.
            </li>
            <li>Gezegenlerin hangi burçta olduğunu ve ne anlama geldiğini gör.</li>
          </ol>
        </section>

        <DmTeklifi />

        <p className="tiny-copy">
          Astroloji bir yorum alanıdır; kesin öngörü ya da uzman tavsiyesi yerine geçmez.{" "}
          <Link href="/ornek-rapor">Örnek bir yorumu oku</Link>
        </p>
      </div>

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
