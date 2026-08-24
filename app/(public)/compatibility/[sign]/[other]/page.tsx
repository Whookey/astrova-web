import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ui/ad-slot";
import { publicAdSlotArticle } from "@/lib/config/env";
import { AppCta } from "@/components/public/app-cta";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  elementTr,
  isZodiacSign,
  modalityTr,
  signElement,
  signModality,
  signNameTr,
  signSymbol,
} from "@/lib/content/astro-basics";
import {
  getCompatibilityReport,
  getRankedPartners,
} from "@/lib/content/compatibility-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";
import { ReportCta } from "@/components/public/report-cta";

type PageProps = { params: Promise<{ sign: string; other: string }> };

export function generateStaticParams() {
  return zodiacSigns.flatMap((sign) =>
    zodiacSigns.map((other) => ({ sign, other })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign, other } = await params;
  if (!isZodiacSign(sign) || !isZodiacSign(other)) return {};
  const report = getCompatibilityReport(sign, other);
  const nameA = signNameTr[sign];
  const nameB = signNameTr[other];

  return withPublicMetadata({
    pathname: `/compatibility/${sign}/${other}`,
    title: `${nameA} ve ${nameB} Uyumu — %${report.score}`,
    description: `${nameA} ve ${nameB} burçları uyumlu mu? Aşk, iletişim ve uzun vadeli ilişki uyumu, güçlü yönler ve dikkat edilmesi gerekenler.`,
    imagePath: `/zodiac/${sign}/opengraph-image`,
  });
}

export default async function CompatibilityPairPage({ params }: PageProps) {
  const { sign, other } = await params;
  if (!isZodiacSign(sign) || !isZodiacSign(other)) notFound();

  const a: ZodiacSign = sign;
  const b: ZodiacSign = other;
  const report = getCompatibilityReport(a, b);
  const nameA = signNameTr[a];
  const nameB = signNameTr[b];
  const topPartners = getRankedPartners(a).filter((item) => item.sign !== a).slice(0, 6);

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burç Uyumu", href: "/compatibility" },
          { label: nameA, href: `/compatibility/${a}` },
          { label: nameB, href: `/compatibility/${a}/${b}` },
        ]}
      />

      <header className="hero-card page-stack">
        <div className="pair-hero">
          <span className="pair-hero__sign" aria-hidden="true">{signSymbol[a]}</span>
          <span className="pair-hero__score">
            <strong>%{report.score}</strong>
            <span className="tiny-copy">{report.verdict}</span>
          </span>
          <span className="pair-hero__sign" aria-hidden="true">{signSymbol[b]}</span>
        </div>
        <h1 className="page-title">{nameA} ve {nameB} Uyumu</h1>
        <p className="page-copy">{report.summary}</p>
        <div className="meta-row">
          <span className="meta-chip">
            {nameA}: {elementTr[signElement[a]]} · {modalityTr[signModality[a]]}
          </span>
          <span className="meta-chip">
            {nameB}: {elementTr[signElement[b]]} · {modalityTr[signModality[b]]}
          </span>
        </div>
      </header>

      {report.sections.map((section) => (
        <section key={section.heading} className="card page-stack">
          <h2 className="section-title">{section.heading}</h2>
          <p className="page-copy">{section.body}</p>
        </section>
      ))}

      <div className="split-grid">
        <section className="card page-stack">
          <h2 className="section-title">Güçlü yönleriniz</h2>
          <ul className="bullet-list bullet-list--positive">
            {report.strengths.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section className="card page-stack">
          <h2 className="section-title">Dikkat etmeniz gerekenler</h2>
          <ul className="bullet-list bullet-list--warning">
            {report.frictions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card page-stack">
        <h2 className="section-title">Bu ilişki için tavsiye</h2>
        <p className="page-copy">{report.advice}</p>
      </section>

      <ReportCta />

      <AdSlot slot={publicAdSlotArticle} className="ad-slot--inline" />

      <AppCta
        title="İki burcun günlük enerjisini birlikte takip et"
        description="Astrova'da kendi burcunun günlük analizini gör, burç odalarında aynı burçtan insanlarla tanış."
      />

      <section className="pub-section">
        <h2 className="section-title">{nameA} burcunun en uyumlu olduğu burçlar</h2>
        <div className="score-grid">
          {topPartners.map((item) => (
            <Link
              key={item.sign}
              href={`/compatibility/${a}/${item.sign}`}
              className="score-card"
              data-active={item.sign === b}
            >
              <span className="score-card__symbol" aria-hidden="true">{signSymbol[item.sign]}</span>
              <strong className="score-card__name">{signNameTr[item.sign]}</strong>
              <span className="score-card__value">%{item.score}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">{nameB} burcunun diğer eşleşmeleri</h2>
        <div className="chip-grid">
          {zodiacSigns.map((item) => (
            <Link key={item} className="chip-link" href={`/compatibility/${b}/${item}`}>
              {signNameTr[b]} – {signNameTr[item]}
            </Link>
          ))}
        </div>
      </section>

      <FaqBlock faqs={report.faqs} />

      <section className="seo-block">
        <h2>Burç Uyumu Nasıl Yorumlanır?</h2>
        <p>
          Burç uyumu, iki burcun element (ateş, toprak, hava, su) ve modalite (öncü, sabit, değişken)
          ilişkisine bakılarak yorumlanır. Aynı elementi paylaşan burçlar birbirini kolay anlar; farklı
          elementler ise birbirini tamamlayabilir ya da zorlayabilir. {nameA} {elementTr[signElement[a]].toLowerCase()},{" "}
          {nameB} ise {elementTr[signElement[b]].toLowerCase()} elementindedir.
        </p>
        <p>
          Yüksek puan ilişkinin kendiliğinden yürüyeceği, düşük puan ise yürümeyeceği anlamına gelmez.
          Uyum puanı yalnızca hangi alanların doğal, hangilerinin bilinçli çaba gerektirdiğini gösterir.
          Gerçek ilişkilerde belirleyici olan iletişim, zamanlama ve karşılıklı istektir.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `${nameA} ve ${nameB} Uyumu`,
          inLanguage: "tr",
          articleSection: "Burç Uyumu",
          publisher: { "@type": "Organization", name: "Astrova" },
        }}
      />
    </div>
  );
}
