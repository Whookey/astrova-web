import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqBlock } from "@/components/public/faq-block";
import { NewsletterSignup } from "@/components/public/newsletter-signup";
import { ToolLinks } from "@/components/public/tool-links";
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
  signRuler,
  signSymbol,
} from "@/lib/content/astro-basics";
import {
  getGuideBody,
  getGuideTitle,
  getZodiacProfile,
  type GuidePeriod,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";
import { ReportCta } from "@/components/public/report-cta";

type PageProps = { params: Promise<{ sign: string; period: string }> };

const periods: GuidePeriod[] = ["weekly", "monthly", "yearly"];

const periodLabel: Record<GuidePeriod, string> = {
  weekly: "Haftalık",
  monthly: "Aylık",
  yearly: "Yıllık",
};

const periodWindow: Record<GuidePeriod, string> = {
  weekly: "bu hafta",
  monthly: "bu ay",
  yearly: "bu yıl",
};

const periodIntro: Record<GuidePeriod, string> = {
  weekly:
    "Haftalık rehber, önümüzdeki yedi günün genel temasını ve hangi alanlara ağırlık vermenin işe yarayacağını özetler.",
  monthly:
    "Aylık rehber, ayın geneline yayılan eğilimleri ve hangi dönemlerde hızlanıp hangi dönemlerde beklemenin daha verimli olduğunu anlatır.",
  yearly:
    "Yıllık rehber, uzun vadeli hedefler ve kalıcı düzen kurmak isteyenler için yılın ana temasını çerçeveler.",
};

function isPeriod(value: string): value is GuidePeriod {
  return periods.includes(value as GuidePeriod);
}

// Listedeki parametreler burcun/konunun tamami; disinda kalan bir deger
// gecerli bir sayfa degil. dynamicParams acikken Next bunlari istek aninda
// uretmeye calisiyordu: sayfa notFound() cagirsa bile yanit 200 donuyor ve
// arama motoru bunu "soft 404" olarak sayiyordu. Kapali olunca Next listede
// olmayan her parametreye render'a hic girmeden gercek 404 veriyor.
export const dynamicParams = false;

export function generateStaticParams() {
  return zodiacSigns.flatMap((sign) => periods.map((period) => ({ sign, period })));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign, period } = await params;
  if (!isZodiacSign(sign) || !isPeriod(period)) return {};
  const name = signNameTr[sign];

  return withPublicMetadata({
    pathname: `/guides/${sign}/${period}`,
    title: `${name} Burcu ${periodLabel[period]} Yorum ve Rehber`,
    description: `${name} burcu için ${periodLabel[period].toLowerCase()} rehber: aşk, kariyer ve para başlıklarında ${periodWindow[period]} öne çıkan temalar.`,
  });
}

export default async function GuidePage({ params }: PageProps) {
  const { sign, period } = await params;
  if (!isZodiacSign(sign) || !isPeriod(period)) notFound();

  const safeSign: ZodiacSign = sign;
  const safePeriod: GuidePeriod = period;
  const name = signNameTr[safeSign];
  const profile = getZodiacProfile(safeSign);
  const element = signElement[safeSign];

  const faqs = [
    {
      question: `${name} burcu ${periodWindow[safePeriod]} nasıl bir dönem geçirecek?`,
      answer: getGuideBody("tr", safeSign, safePeriod),
    },
    {
      question: `${name} burcunun genel özellikleri nelerdir?`,
      answer: `${profile.traitSummary.tr} ${name} burcu ${signDateRangeTr[safeSign]} tarihleri arasında doğanları kapsar; elementi ${elementTr[element]}, yönetici gezegeni ${signRuler[safeSign]}'dir.`,
    },
    {
      question: `${name} burcu ${periodWindow[safePeriod]} aşk hayatında neye dikkat etmeli?`,
      answer: profile.loveSummary.tr,
    },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burç Yorumları", href: "/horoscope" },
          { label: name, href: `/zodiac/${safeSign}` },
          { label: `${periodLabel[safePeriod]} Rehber`, href: `/guides/${safeSign}/${safePeriod}` },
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
            <h1 className="page-title">{getGuideTitle("tr", safeSign, safePeriod)}</h1>
          </div>
        </div>
        <p className="page-copy">{periodIntro[safePeriod]}</p>
      </header>

      <section className="card page-stack">
        <h2 className="section-title">Genel görünüm</h2>
        <p className="page-copy">{getGuideBody("tr", safeSign, safePeriod)}</p>
      </section>

      <div className="split-grid">
        <section className="card page-stack">
          <h2 className="section-title">Aşk ve ilişkiler</h2>
          <p className="page-copy">{profile.loveSummary.tr}</p>
        </section>
        <section className="card page-stack">
          <h2 className="section-title">Kariyer</h2>
          <p className="page-copy">{profile.careerSummary.tr}</p>
        </section>
      </div>

      <section className="card page-stack">
        <h2 className="section-title">Para ve finans</h2>
        <p className="page-copy">{profile.moneySummary.tr}</p>
      </section>

      

      <ReportCta signName={name} />

      <section className="pub-section">
        <h2 className="section-title">{name} burcu için diğer dönemler</h2>
        <div className="inline-actions">
          {periods.map((item) => (
            <Link
              key={item}
              className={item === safePeriod ? "button" : "button--ghost"}
              href={`/guides/${safeSign}/${item}`}
            >
              {periodLabel[item]} Rehber
            </Link>
          ))}
          <Link className="button--ghost" href={`/horoscope/daily/${safeSign}`}>
            Günlük Yorum
          </Link>
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">
          Diğer burçların {periodLabel[safePeriod].toLowerCase()} rehberi
        </h2>
        <div className="chip-grid">
          {zodiacSigns
            .filter((item) => item !== safeSign)
            .map((item) => (
              <Link key={item} className="chip-link" href={`/guides/${item}/${safePeriod}`}>
                <span aria-hidden="true">{signSymbol[item]}</span> {signNameTr[item]}
              </Link>
            ))}
        </div>
      </section>

      <FaqBlock faqs={faqs} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: getGuideTitle("tr", safeSign, safePeriod),
          inLanguage: "tr",
          articleSection: "Astroloji",
          publisher: { "@type": "Organization", name: "Astrova" },
        }}
      />
      <NewsletterSignup source="guides" />

      <ToolLinks />

    </div>
  );
}
