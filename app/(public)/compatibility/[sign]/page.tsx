import { ReportCta } from "@/components/public/report-cta";
import { HizliBaslangic } from "@/components/public/hizli-baslangic";
import { NewsletterSignup } from "@/components/public/newsletter-signup";
import { ToolLinks } from "@/components/public/tool-links";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  elementClassName,
  elementTr,
  isZodiacSign,
  modalityTr,
  signDateRangeTr,
  signElement,
  signModality,
  signNameTr,
  signSymbol,
} from "@/lib/content/astro-basics";
import { getRankedPartners } from "@/lib/content/compatibility-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ sign: string }> };

// Listedeki parametreler burcun/konunun tamami; disinda kalan bir deger
// gecerli bir sayfa degil. dynamicParams acikken Next bunlari istek aninda
// uretmeye calisiyordu: sayfa notFound() cagirsa bile yanit 200 donuyor ve
// arama motoru bunu "soft 404" olarak sayiyordu. Kapali olunca Next listede
// olmayan her parametreye render'a hic girmeden gercek 404 veriyor.
export const dynamicParams = false;

export function generateStaticParams() {
  return zodiacSigns.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign } = await params;
  if (!isZodiacSign(sign)) return {};
  const name = signNameTr[sign];

  return withPublicMetadata({
    pathname: `/compatibility/${sign}`,
    title: `${name} Burcu Uyumu — Hangi Burçla Anlaşır?`,
    description: `${name} burcunun 12 burçla uyum puanları. ${name} burcu en çok hangi burçla anlaşır, hangi eşleşmeler çaba ister?`,
  });
}

export default async function CompatibilitySignPage({ params }: PageProps) {
  const { sign } = await params;
  if (!isZodiacSign(sign)) notFound();

  const safeSign: ZodiacSign = sign;
  const name = signNameTr[safeSign];
  const element = signElement[safeSign];
  const ranked = getRankedPartners(safeSign);
  const best = ranked.filter((item) => item.sign !== safeSign).slice(0, 3);
  const hardest = [...ranked].reverse().slice(0, 3);

  const faqs = [
    {
      question: `${name} burcu en çok hangi burçla anlaşır?`,
      answer: `${name} burcunun en yüksek uyum gösterdiği burçlar: ${best
        .map((item) => `${signNameTr[item.sign]} (%${item.score})`)
        .join(", ")}. Bu eşleşmelerde element ve modalite ilişkisi doğal bir akış sağlar.`,
    },
    {
      question: `${name} burcu hangi burçlarla zorlanır?`,
      answer: `${name} burcu için daha fazla çaba isteyen eşleşmeler: ${hardest
        .map((item) => `${signNameTr[item.sign]} (%${item.score})`)
        .join(", ")}. Düşük puan ilişkinin yürümeyeceği anlamına gelmez; yalnızca iletişim ve zamanlamaya daha çok özen gerektiğini gösterir.`,
    },
    {
      question: `${name} burcunun özellikleri nelerdir?`,
      answer: `${name} burcu ${signDateRangeTr[safeSign]} tarihleri arasında doğanları kapsar. Elementi ${elementTr[element]}, modalitesi ${modalityTr[signModality[safeSign]]}'dir.`,
    },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burç Uyumu", href: "/compatibility" },
          { label: name, href: `/compatibility/${safeSign}` },
        ]}
      />

      <header className="hero-card page-stack">
        <div className="sign-hero-header">
          <span className="sign-hero-badge" aria-hidden="true">{signSymbol[safeSign]}</span>
          <div className="sign-hero-header__copy">
            <div className="meta-row">
              <span className={`element-badge ${elementClassName[element]}`}>{elementTr[element]}</span>
              <span className="meta-chip">{modalityTr[signModality[safeSign]]}</span>
            </div>
            <h1 className="page-title">{name} Burcu Uyumu</h1>
          </div>
        </div>
        <p className="page-copy">
          {name} burcunun 12 burçla uyum tablosu aşağıda. Bir burca tıklayarak aşk, iletişim ve uzun
          vadeli ilişki başlıklarında detaylı analizi okuyabilirsin.
        </p>
      </header>

      {/* Bu sayfa on iki esleşmeyi siraliyor; ziyaretcinin aradigi tek bir
          ikili ve o ikilinin gercek hali iki haritada. */}
      <HizliBaslangic
        cumle="Bu sıralama güneş burçlarına bakar. İkinizin doğum saatini ve şehrini de girerseniz aranızdaki gerçek açıları ücretsiz görürsünüz."
        eylem="Uyumumuzu Ücretsiz Hesapla"
        href="/iliski-raporu"
      />

      <section className="pub-section">
        <h2 className="section-title">{name} burcunun uyum tablosu</h2>
        <div className="score-grid">
          {ranked.map((item) => (
            <Link
              key={item.sign}
              href={`/compatibility/${safeSign}/${item.sign}`}
              className="score-card"
            >
              <span className="score-card__symbol" aria-hidden="true">{signSymbol[item.sign]}</span>
              <strong className="score-card__name">{signNameTr[item.sign]}</strong>
              <span className="score-card__value">%{item.score}</span>
            </Link>
          ))}
        </div>
      </section>

      <ReportCta signName={name} context="compatibility" />

      <section className="pub-section">
        <h2 className="section-title">Diğer burçların uyum tabloları</h2>
        <div className="chip-grid">
          {zodiacSigns
            .filter((item) => item !== safeSign)
            .map((item) => (
              <Link key={item} className="chip-link" href={`/compatibility/${item}`}>
                <span aria-hidden="true">{signSymbol[item]}</span> {signNameTr[item]} Uyumu
              </Link>
            ))}
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">{name} burcu hakkında</h2>
        <div className="inline-actions">
          <Link className="button--ghost" href={`/zodiac/${safeSign}`}>Burç Özellikleri</Link>
          <Link className="button--ghost" href={`/horoscope/daily/${safeSign}`}>Günlük Yorum</Link>
          <Link className="button--ghost" href={`/zodiac/${safeSign}/love`}>Aşk Rehberi</Link>
          <Link className="button--ghost" href={`/guides/${safeSign}/monthly`}>Aylık Rehber</Link>
        </div>
      </section>

      <FaqBlock faqs={faqs} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: `${name} Burcu Uyumu`,
          inLanguage: "tr",
          hasPart: ranked.map((item) => ({
            "@type": "Article",
            name: `${name} ve ${signNameTr[item.sign]} Uyumu`,
            url: `/compatibility/${safeSign}/${item.sign}`,
          })),
        }}
      />
      <NewsletterSignup source="compatibility" />

      <ToolLinks />

    </div>
  );
}
