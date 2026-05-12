import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getLocalizedSignName,
  getZodiacProfile,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = {
  params: Promise<{ locale: string; sign: string }>;
};

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) =>
    zodiacSigns.map((sign) => ({ locale, sign })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const signName = getLocalizedSignName(safeSign, safeLocale);

  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/zodiac/${safeSign}`,
    title: safeLocale === "tr" ? `${signName} Burcu — Kişilik, Aşk ve Kariyer` : `${signName} Zodiac Sign — Personality, Love & Career`,
    description:
      safeLocale === "tr"
        ? `${signName} burcunun karakter, aşk, kariyer ve para eğilimlerini kısa ve anlaşılır şekilde öğren.`
        : `Learn ${signName} personality, love, career, and money tendencies in a concise format.`,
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

const elementClass: Record<string, string> = {
  Ateş: "element-badge--fire",
  Fire: "element-badge--fire",
  Toprak: "element-badge--earth",
  Earth: "element-badge--earth",
  Hava: "element-badge--air",
  Air: "element-badge--air",
  Su: "element-badge--water",
  Water: "element-badge--water",
};

export default async function ZodiacSignPage({ params }: PageProps) {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const signName = profile.names[safeLocale];
  const elementKey = profile.element[safeLocale];
  const elemClass = elementClass[elementKey] ?? "element-badge--air";

  const faqs = [
    {
      q: t(safeLocale, `${signName} burcu ilişkide neye önem verir?`, `What does ${signName} value in relationships?`),
      a: profile.loveSummary[safeLocale],
    },
    {
      q: t(safeLocale, `${signName} kariyerde nasıl öne çıkar?`, `How does ${signName} stand out in career?`),
      a: profile.careerSummary[safeLocale],
    },
    {
      q: t(safeLocale, `${signName} parayı nasıl yönetir?`, `How does ${signName} handle money?`),
      a: profile.moneySummary[safeLocale],
    },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: t(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: t(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          { label: signName, href: `/${safeLocale}/zodiac/${safeSign}` },
        ]}
      />

      {/* Sign header */}
      <header className="hero-card page-stack">
        <div className="sign-hero-header">
          <span className="sign-hero-badge" aria-hidden="true">
            {signSymbols[safeSign]}
          </span>
          <div className="sign-hero-header__copy">
            <div className="meta-row">
              <span className={`element-badge ${elemClass}`}>{elementKey}</span>
              <span className="meta-chip">{profile.modality[safeLocale]}</span>
            </div>
            <h1 className="page-title">{signName}</h1>
          </div>
        </div>
        <p className="page-copy">{profile.traitSummary[safeLocale]}</p>
        <div className="hero-actions">
          <Link className="button" href={`/${safeLocale}/horoscope/daily/${safeSign}`}>
            {t(safeLocale, "Günlük Yorum", "Daily Horoscope")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/compatibility/${safeSign}/libra`}>
            {t(safeLocale, "Uyum Rehberi", "Compatibility Guide")}
          </Link>
        </div>
      </header>

      {/* Content sections */}
      <div className="topic-grid">
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">💛</span>
            {t(safeLocale, "Aşk & İlişkiler", "Love & Relationships")}
          </p>
          <p className="topic-card__body">{profile.loveSummary[safeLocale]}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">💼</span>
            {t(safeLocale, "Kariyer", "Career")}
          </p>
          <p className="topic-card__body">{profile.careerSummary[safeLocale]}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">💰</span>
            {t(safeLocale, "Para & Finans", "Money & Finance")}
          </p>
          <p className="topic-card__body">{profile.moneySummary[safeLocale]}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">✦</span>
            {t(safeLocale, "Genel Karakter", "Personality")}
          </p>
          <p className="topic-card__body">{profile.traitSummary[safeLocale]}</p>
        </div>
      </div>

      {/* Quick links */}
      <section className="card page-stack">
        <h2 className="section-title">{t(safeLocale, "Bu Burç İçin Rehberler", "Guides for This Sign")}</h2>
        <div className="inline-actions">
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/traits`}>
            {t(safeLocale, "Kişilik Özellikleri", "Traits")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/love`}>
            {t(safeLocale, "Aşk", "Love")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/career`}>
            {t(safeLocale, "Kariyer", "Career")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/money`}>
            {t(safeLocale, "Para", "Money")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/weekly`}>
            {t(safeLocale, "Haftalık Rehber", "Weekly Guide")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/monthly`}>
            {t(safeLocale, "Aylık Rehber", "Monthly Guide")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/yearly`}>
            {t(safeLocale, "Yıllık Rehber", "Yearly Guide")}
          </Link>
        </div>
      </section>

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
