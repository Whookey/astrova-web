import { ReportCta } from "@/components/public/report-cta";
import { ToolLinks } from "@/components/public/tool-links";
import type { Metadata } from "next";
import Link from "next/link";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { SunSignCalculator } from "@/components/public/sun-sign-calculator";
import {
  elementTr,
  signDateRangeTr,
  signElement,
  signNameTr,
  signRuler,
  signSymbol,
} from "@/lib/content/astro-basics";
import { zodiacSigns } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

export const metadata: Metadata = withPublicMetadata({
  pathname: "/burc-hesaplama",
  title: "Burç Hesaplama — Doğum Tarihine Göre Burcun",
  description:
    "Doğum tarihini gir, güneş burcunu saniyeler içinde öğren. 12 burcun tarih aralıkları, elementleri ve yönetici gezegenleri.",
  ogType: "website",
});

const faqs = [
  {
    question: "Burcum nasıl hesaplanır?",
    answer:
      "Güneş burcu yalnızca doğum tarihine göre belirlenir; doğum saatine ihtiyaç yoktur. Doğum tarihin hangi burcun tarih aralığına düşüyorsa güneş burcun odur. Yukarıdaki araca doğum tarihini girerek anında öğrenebilirsin.",
  },
  {
    question: "İki burcun sınırında doğdum, hangisiyim?",
    answer:
      "Burç geçişleri her yıl birkaç saat kayabilir. Tarihin bir burcun son veya ilk gününe denk geliyorsa, kesin sonuç için doğum saatini de dikkate alan bir doğum haritası hesaplaması gerekir. Bu duruma astrolojide 'kuspta doğmak' denir.",
  },
  {
    question: "Güneş burcu ile yükselen burç arasındaki fark nedir?",
    answer:
      "Güneş burcu temel karakteri ve öz kimliği, yükselen burç ise dışarıya yansıyan ilk izlenimi ve tavrı anlatır. Güneş burcu için sadece tarih yeterliyken, yükselen burç için doğum saati ve doğum yeri de gerekir.",
  },
  {
    question: "Burcum yaşım ilerledikçe değişir mi?",
    answer:
      "Hayır. Güneş burcu doğum anına bağlıdır ve hayat boyu değişmez. Değişen şey, gökyüzündeki güncel gezegen hareketlerinin burcunla kurduğu ilişkidir; günlük ve aylık yorumlar bunu anlatır.",
  },
];

export default function SunSignCalculatorPage() {
  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burç Hesaplama", href: "/burc-hesaplama" },
        ]}
      />

      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">Ücretsiz araç</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            Burç Hesaplama
          </h1>
          <p className="pub-section__copy">
            Doğum tarihini gir, güneş burcunu ve temel özelliklerini anında gör. Sonuçla birlikte
            günlük yorumuna ve uyum tablona tek tıkla geçebilirsin.
          </p>
        </div>

        <SunSignCalculator />
      </section>

      <section className="pub-section">
        <h2 className="section-title">Burç tarihleri tablosu</h2>
        <div className="table-scroll">
          <table className="data-table">
            <caption className="sr-only">12 burcun tarih aralıkları, elementleri ve yönetici gezegenleri</caption>
            <thead>
              <tr>
                <th scope="col">Burç</th>
                <th scope="col">Tarih aralığı</th>
                <th scope="col">Element</th>
                <th scope="col">Yönetici gezegen</th>
              </tr>
            </thead>
            <tbody>
              {zodiacSigns.map((sign) => (
                <tr key={sign}>
                  <th scope="row">
                    <Link href={`/zodiac/${sign}`}>
                      <span aria-hidden="true">{signSymbol[sign]}</span> {signNameTr[sign]}
                    </Link>
                  </th>
                  <td>{signDateRangeTr[sign]}</td>
                  <td>{elementTr[signElement[sign]]}</td>
                  <td>{signRuler[sign]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Sonraki adım</h2>
        <div className="tool-grid">
          <Link href="/yukselen-burc-hesaplama" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">🌅</span>
            <strong className="tool-card__title">Yükselen Burç Hesaplama</strong>
            <span className="tool-card__text">Doğum saati ve yerinle yükselen burcunu öğren.</span>
          </Link>
          <Link href="/compatibility" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">💞</span>
            <strong className="tool-card__title">Burç Uyumu</strong>
            <span className="tool-card__text">İki burcun uyum puanını ve detaylı analizini gör.</span>
          </Link>
          <Link href="/horoscope" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">📅</span>
            <strong className="tool-card__title">Günlük Burç Yorumları</strong>
            <span className="tool-card__text">12 burcun bugünkü yorumu tek sayfada.</span>
          </Link>
        </div>
      </section>

      <ReportCta context="sun" />

      <FaqBlock faqs={faqs} />

      <section className="seo-block">
        <h2>Güneş Burcu Nedir?</h2>
        <p>
          Güneş burcu, doğduğun anda Güneş&apos;in hangi burçta bulunduğunu gösterir ve astrolojide
          kimliğin, temel motivasyonun ve kendini ifade etme biçiminin göstergesi kabul edilir. Günlük
          hayatta &quot;burcun ne?&quot; sorusunun cevabı güneş burcudur.
        </p>
        <p>
          Doğum haritasının tamamı yalnızca güneş burcundan ibaret değildir. Ay burcu duygusal
          ihtiyaçları, yükselen burç ise dışarıya yansıyan tavrı anlatır. Daha kapsamlı bir okuma için
          üçünü birlikte değerlendirmek gerekir.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Astrova Burç Hesaplama",
          applicationCategory: "LifestyleApplication",
          operatingSystem: "Web",
          inLanguage: "tr",
          offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
        }}
      />
      <ToolLinks omit="/burc-hesaplama" />

    </div>
  );
}
