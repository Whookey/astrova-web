import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { getCompatibleSigns } from "@/lib/astrology/compatibility";
import {
  getLocalizedSignName,
  getZodiacProfile,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = {
  params: Promise<{ locale: string; sign: string; withSign: string }>;
};

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) =>
    zodiacSigns.flatMap((sign) => zodiacSigns.map((withSign) => ({ locale, sign, withSign }))),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, sign, withSign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const left = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const right = (zodiacSigns.includes(withSign as ZodiacSign) ? withSign : "libra") as ZodiacSign;

  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/compatibility/${left}/${right}`,
    title:
      safeLocale === "tr"
        ? `${getLocalizedSignName(left, safeLocale)} ve ${getLocalizedSignName(right, safeLocale)} Uyumu`
        : `${getLocalizedSignName(left, safeLocale)} and ${getLocalizedSignName(right, safeLocale)} Compatibility`,
    description:
      safeLocale === "tr"
        ? "İlişki dinamiği, iletişim tarzı ve birlikte büyüme alanları için kısa uyum rehberi."
        : "A concise compatibility guide for relationship dynamics, communication style, and growth areas.",
  });
}

function t(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

const signSymbols: Record<ZodiacSign, string> = {
  aries: "♈",
  taurus: "♉",
  gemini: "♊",
  cancer: "♋",
  leo: "♌",
  virgo: "♍",
  libra: "♎",
  scorpio: "♏",
  sagittarius: "♐",
  capricorn: "♑",
  aquarius: "♒",
  pisces: "♓",
};

export default async function CompatibilityPage({ params }: PageProps) {
  const { locale, sign, withSign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const left = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const right = (zodiacSigns.includes(withSign as ZodiacSign) ? withSign : "libra") as ZodiacSign;

  const leftProfile = getZodiacProfile(left);
  const rightProfile = getZodiacProfile(right);
  const leftName = leftProfile.names[safeLocale];
  const rightName = rightProfile.names[safeLocale];

  const leftCompatibles = getCompatibleSigns(left);
  const rightCompatibles = getCompatibleSigns(right);
  const mutualEntry = leftCompatibles.find((e) => e.sign === right);
  const reverseEntry = rightCompatibles.find((e) => e.sign === left);
  const score = mutualEntry?.score ?? reverseEntry?.score ?? null;
  const dynamicText =
    mutualEntry?.reason ??
    t(
      safeLocale,
      "Bu iki burç birbirinden farklı enerjiler taşır. Farklılıkları güce dönüştürmek için açık iletişim ve saygı temel taşlardır.",
      "These two signs carry different energies. Open communication and mutual respect are key to turning differences into strengths.",
    );

  const faqs = [
    {
      q: t(
        safeLocale,
        `${leftName} ve ${rightName} birbirine uyumlu mu?`,
        `Are ${leftName} and ${rightName} compatible?`,
      ),
      a: dynamicText,
    },
    {
      q: t(
        safeLocale,
        `${leftName} ilişkide ne arar?`,
        `What does ${leftName} look for in a relationship?`,
      ),
      a: leftProfile.loveSummary[safeLocale],
    },
    {
      q: t(
        safeLocale,
        `${rightName} ilişkide ne arar?`,
        `What does ${rightName} look for in a relationship?`,
      ),
      a: rightProfile.loveSummary[safeLocale],
    },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: t(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: t(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          {
            label: t(safeLocale, "Uyum", "Compatibility"),
            href: `/${safeLocale}/compatibility/${left}/${right}`,
          },
        ]}
      />

      {/* Header with pair display */}
      <header className="hero-card page-stack">
        <div className="signs-pair">
          <span className="signs-pair__symbol" aria-hidden="true">{signSymbols[left]}</span>
          <span className="signs-pair__sep">&</span>
          <span className="signs-pair__symbol" aria-hidden="true">{signSymbols[right]}</span>
        </div>
        <h1 className="page-title">
          {t(
            safeLocale,
            `${leftName} & ${rightName} Uyumu`,
            `${leftName} & ${rightName} Compatibility`,
          )}
        </h1>
        {score !== null && (
          <div className="compat-score-block">
            <div className="compat-score-ring" aria-label={`${score}%`}>{score}%</div>
            <div className="compat-score-body">
              <p className="compat-score-label">
                {t(safeLocale, "Uyum Puanı", "Compatibility Score")}
              </p>
              <p className="compat-score-note">
                {t(
                  safeLocale,
                  "Bu puan genel burç dinamiğini özetler; ilişki sonucunu garantilemez.",
                  "This score summarizes general zodiac dynamics, not a guaranteed relationship outcome.",
                )}
              </p>
            </div>
          </div>
        )}
      </header>

      {/* Dynamics */}
      <section className="card page-stack">
        <h2 className="section-title">{t(safeLocale, "İlişki Dinamiği", "Relationship Dynamics")}</h2>
        <p className="page-copy">{dynamicText}</p>
        <p className="page-copy">
          {t(
            safeLocale,
            "Net beklentiler, düzenli iletişim ve ortak hedefler her burç çiftinde uyumu güçlendirir.",
            "Clear expectations, regular communication, and shared goals strengthen compatibility in any pairing.",
          )}
        </p>
      </section>

      {/* Topic cards */}
      <div className="topic-grid">
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">{signSymbols[left]}</span>
            {leftName}
          </p>
          <p className="topic-card__body">{leftProfile.loveSummary[safeLocale]}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">{signSymbols[right]}</span>
            {rightName}
          </p>
          <p className="topic-card__body">{rightProfile.loveSummary[safeLocale]}</p>
        </div>
      </div>

      {/* FAQ */}
      <section className="card page-stack">
        <h2 className="section-title">{t(safeLocale, "Sık Sorulanlar", "FAQs")}</h2>
        <div className="page-stack" style={{ gap: "10px" }}>
          {faqs.map((item) => (
            <article key={item.q} className="settings-item">
              <strong>{item.q}</strong>
              <span className="muted">{item.a}</span>
            </article>
          ))}
        </div>
      </section>

      {/* Related links */}
      <div className="inline-actions">
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${left}`}>
          {t(safeLocale, `${leftName} rehberi`, `${leftName} guide`)}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${right}`}>
          {t(safeLocale, `${rightName} rehberi`, `${rightName} guide`)}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/horoscope/daily/${left}`}>
          {t(safeLocale, `${leftName} günlük yorum`, `${leftName} daily`)}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/horoscope/daily/${right}`}>
          {t(safeLocale, `${rightName} günlük yorum`, `${rightName} daily`)}
        </Link>
      </div>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.a,
            },
          })),
        }}
      />
    </div>
  );
}
