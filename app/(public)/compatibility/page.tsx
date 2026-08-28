import { ReportCta } from "@/components/public/report-cta";
import { ToolLinks } from "@/components/public/tool-links";
import type { Metadata } from "next";
import Link from "next/link";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { CompatibilityPicker } from "@/components/public/compatibility-picker";
import { signNameTr, signSymbol } from "@/lib/content/astro-basics";
import { getCompatibilityScore } from "@/lib/content/compatibility-content";
import { zodiacSigns } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

export const metadata: Metadata = withPublicMetadata({
  pathname: "/compatibility",
  title: "Burç Uyumu — 12 Burcun Uyum Tablosu",
  description:
    "İki burcu seç, 100 üzerinden uyum puanını ve detaylı aşk, iletişim ve ilişki analizini gör. 144 burç eşleşmesinin tamamı.",
  ogType: "website",
});

const faqs = [
  {
    question: "Burç uyumu nasıl hesaplanır?",
    answer:
      "Burç uyumu, iki burcun element (ateş, toprak, hava, su) ve modalite (öncü, sabit, değişken) ilişkisine bakılarak yorumlanır. Aynı elementi paylaşan burçlar birbirini daha kolay anlar; ateş-hava ve toprak-su eşleşmeleri birbirini besler.",
  },
  {
    question: "Düşük uyum puanı ilişkinin yürümeyeceği anlamına mı gelir?",
    answer:
      "Hayır. Uyum puanı yalnızca hangi alanların doğal geldiğini, hangilerinin bilinçli çaba gerektirdiğini gösterir. Gerçek ilişkilerde belirleyici olan iletişim, zamanlama ve karşılıklı istektir.",
  },
  {
    question: "Uyuma güneş burcuna mı yoksa yükselen burca mı bakılmalı?",
    answer:
      "İlişki uyumunda çoğu astrolog hem güneş burcuna hem de yükselen burca bakar. Yükselen burcunu bilmiyorsan yükselen burç hesaplama aracımızla öğrenebilir, ardından iki farklı eşleşmeyi de okuyabilirsin.",
  },
  {
    question: "Aynı burçtan iki kişi uyumlu olur mu?",
    answer:
      "Aynı burçtan iki kişi birbirini çok kolay anlar çünkü aynı hızda ve aynı dille düşünürler. Zorluk, aynı kör noktayı paylaşmalarıdır: ikisi de aynı konuda zorlanır ve aynı anda inatlaşabilir.",
  },
];

export default function CompatibilityHubPage() {
  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burç Uyumu", href: "/compatibility" },
        ]}
      />

      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">144 eşleşmenin tamamı</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            Burç Uyumu
          </h1>
          <p className="pub-section__copy">
            İki burcu seç; 100 üzerinden uyum puanını, aşk ve iletişim analizini, güçlü yönleri ve
            dikkat edilmesi gerekenleri hemen gör.
          </p>
        </div>

        <CompatibilityPicker />
      </section>

      <section className="pub-section">
        <h2 className="section-title">Burca göre uyum tabloları</h2>
        <div className="chip-grid">
          {zodiacSigns.map((sign) => (
            <Link key={sign} className="chip-link" href={`/compatibility/${sign}`}>
              <span aria-hidden="true">{signSymbol[sign]}</span> {signNameTr[sign]} Uyumu
            </Link>
          ))}
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Uyum matrisi</h2>
        <p className="pub-section__copy">
          Satırdaki burç ile sütundaki burcun kesişimi, o eşleşmenin uyum puanını gösterir. Bir hücreye
          tıklayarak detaylı analize gidebilirsin.
        </p>
        <div className="matrix-scroll">
          <table className="matrix-table">
            <caption className="sr-only">12 burcun birbiriyle uyum puanı tablosu</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Burç</span>
                </th>
                {zodiacSigns.map((sign) => (
                  <th key={sign} scope="col" title={signNameTr[sign]}>
                    <span aria-hidden="true">{signSymbol[sign]}</span>
                    <span className="sr-only">{signNameTr[sign]}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {zodiacSigns.map((row) => (
                <tr key={row}>
                  <th scope="row">
                    <span aria-hidden="true">{signSymbol[row]}</span>
                    <span className="matrix-table__rowname">{signNameTr[row]}</span>
                  </th>
                  {zodiacSigns.map((col) => {
                    const score = getCompatibilityScore(row, col);
                    const tone = score >= 85 ? "high" : score >= 70 ? "mid" : "low";
                    return (
                      <td key={col} data-tone={tone}>
                        <Link
                          href={`/compatibility/${row}/${col}`}
                          aria-label={`${signNameTr[row]} ve ${signNameTr[col]} uyumu yüzde ${score}`}
                        >
                          {score}
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ReportCta context="compatibility" />

      <FaqBlock faqs={faqs} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Burç Uyumu",
          inLanguage: "tr",
          hasPart: zodiacSigns.map((sign) => ({
            "@type": "CollectionPage",
            name: `${signNameTr[sign]} Burcu Uyumu`,
            url: `/compatibility/${sign}`,
          })),
        }}
      />
      <ToolLinks />

    </div>
  );
}
