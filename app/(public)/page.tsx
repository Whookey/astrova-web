import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { NatalChartForm } from "@/components/public/natal-chart-form";
import { URUN } from "@/lib/content/urun";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  publicSiteUrl,
  shopierPaymentApiEnabled,
  synastryReportEnabled,
  synastryReportPrice,
  teslimatSozu,
} from "@/lib/config/env";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Ana sayfa artik toplulugun akisi degil, urunun kendisi.
//
// Ilk ekranda tek bir is var: baslik, tek satirlik karsilik ve formun kendisi.
// Instagram'dan gelen kisi burada "hangi araci secmeliyim" diye dusunmuyor --
// dusunecegi tek sey dogum tarihini yazmak. Guven maddeleri formun ALTINA
// alindi: uc madde formun onunde durdugunda telefonda dugme ilk ekrana
// sigmiyordu ve maddelerin isi zaten ikna etmek degil, itiraz kapatmak.
//
// Formun altinda sirasiyla: ne ucretsiz ne ucretli, ikinci urun (iliski) ve
// en sonda kesif baglantilari. Kesif bolumu bilerek en zayif agirlikta --
// sekiz esit kart, ziyaretciye satin alacagi seyi degil sitenin envanterini
// gosteriyordu.
//
// /dogum-haritasi ayri duruyor ve kalmali: o sayfa "dogum haritasi hesaplama"
// aramasinin indigi yer ve kendi anlatimi, SSS'i, nasil okunur bolumu var.

export const metadata = withPublicMetadata({
  pathname: "/",
  title: "Astrova — Doğum haritanı ücretsiz çıkar",
  description:
    "Doğum tarihini, saatini ve şehrini gir; gezegenlerinin burç ve ev yerleşimlerini, yükselen burcunu ve element dengeni ücretsiz gör. Haritanın sana ne anlattığını yazan kişiye özel analiz PDF olarak e-postana gelir.",
  // Ana sayfa bir makale degil. Varsayilan "article" kalirsa paylasim
  // onizlemesi sayfayi yayin tarihi olan bir yaziymis gibi tanitiyor.
  ogType: "website",
});

const CURRENCY_SYMBOL: Record<string, string> = {
  TRY: "₺",
  USD: "$",
  EUR: "€",
};

// Kesfet: sitenin geri kalani, tek satirda ve kucuk.
const KESFET = [
  { href: "/horoscope", metin: "Günlük burç yorumları" },
  { href: "/yukselen-burc-hesaplama", metin: "Yükselen burç hesaplama" },
  { href: "/burc-hesaplama", metin: "Burç hesaplama" },
  { href: "/zodiac", metin: "Burç rehberi" },
  { href: "/compatibility", metin: "Burç uyumu tabloları" },
  { href: "/glossary", metin: "Astroloji sözlüğü" },
];

export default function HomePage() {
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? natalReportCurrency;

  return (
    <div className="page-stack">
      {/* İlk ekran tek bir şey söylüyor ve altında tek bir şey var: form.
          Başlık, ziyaretçinin sitede zaten bildiği tek şeyle (burcu) kendi
          haritası arasındaki farkı bir cümlede kuruyor. */}
      <header className="hero-card page-stack home-hero">
        <span className="eyebrow">Kişiye özel astroloji</span>
        <h1 className="page-title home-hero__title">Burcun genel. Haritan sana özel.</h1>
        <p className="page-copy home-hero__lede">
          Doğum bilgilerini gir, haritanı ücretsiz çıkar.
        </p>
      </header>

      <NatalChartForm
        submitLabel="Haritamı Ücretsiz Çıkar"
        paidReport={{
          enabled: natalReportEnabled,
          price: natalReportPrice,
          currency: natalReportCurrency,
          requiresBuyerDetails: shopierPaymentApiEnabled,
          teslimatSozu,
        }}
      />

      {/* Harita hesaplandigi anda ana sayfanin geri kalani kapaniyor (CSS).
          Sonuc ekrani artik sayfanin kendisi: kendi kopru cumlesi, kendi satis
          karti ve kendi sonraki adimi var. Altta duran ikinci bir "uyumunuzu
          hesaplayin" dugmesi ile kesif listesi, satin alma kararinin tam
          altinda ziyaretciye rakip secenek gostermek olurdu. */}
      <div className="home-below page-stack">
        <section className="pub-section">
          <h2 className="section-title">Ücretsiz olan ne, ücretli olan ne?</h2>
          <p className="pub-section__copy">
            Hesaplamanın tamamı ücretsiz. Ücretli olan hesaplama değil, yorum: haritandaki
            yerleşimlerin sende ne anlama geldiğini uzun uzun yazan, sana özel hazırlanan
            analiz.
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
              <span className="eyebrow">
                {URUN.natal.ad} · {symbol}
                {natalReportPrice}
              </span>
              <h3 className="split-cards__title">Haritanın sana ne anlattığı</h3>
              <ul className="offer-card__list">
                <li>Her gezegen için burç, ev ve açı yorumu</li>
                <li>Kariyer ve görünürlük okuması</li>
                <li>En sıkı açıların ne anlama geldiği</li>
                <li>PDF olarak e-postana, tek seferlik ödeme</li>
              </ul>
              <p className="tiny-copy">
                <Link href="/ornek-rapor">Ödemeden önce tam örneği oku →</Link>
              </p>
            </div>
          </div>
          <p className="tiny-copy">
            Astroloji bir yorum alanıdır; kesin öngörü ya da uzman tavsiyesi yerine geçmez.
          </p>
        </section>

        {/* İkinci ürün, kendi başına bir giriş.
          Altı eşit kartın içinde bir satırdı; oysa "sevgilimle uyumlu muyuz"
          sorusu, "doğum haritamı öğreneyim"den daha kolay tıklanıyor ve
          Instagram'dan gelen trafiğin büyük kısmı o soruyla geliyor. */}
        <section className="card next-step">
          <span className="eyebrow">İkinizin haritası</span>
          <h2 className="section-title">Sevgilinle gerçekten uyumlu musun?</h2>
          <p className="page-copy">
            Burç uyumu tabloları 144 ihtimalden birini söyler. Burada iki tam doğum haritası
            karşılaştırılıyor: aranızdaki gezegen açıları, ev bindirmeleri ve hesaplanan
            uyum puanı — ücretsiz.
          </p>
          <div className="inline-actions">
            <Link className="button" href="/iliski-raporu">
              Uyumumuzu Ücretsiz Hesapla
            </Link>
          </div>
          {synastryReportEnabled ? (
            <p className="tiny-copy">
              Açıların ne anlama geldiğini yazan {URUN.sinastri.ad.toLocaleLowerCase("tr")}{" "}
              {symbol}
              {synastryReportPrice} — isteğe bağlı.
            </p>
          ) : null}
        </section>

        <section className="pub-section">
          <h2 className="section-title">Keşfet</h2>
          <div className="chip-grid">
            {KESFET.map((oge) => (
              <Link key={oge.href} className="chip-link" href={oge.href}>
                {oge.metin}
              </Link>
            ))}
          </div>
        </section>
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
