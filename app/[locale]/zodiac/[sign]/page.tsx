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
    title: safeLocale === "tr" ? `${signName} Burcu Rehberi` : `${signName} Zodiac Guide`,
    description:
      safeLocale === "tr"
        ? `${signName} burcunun karakter, aşk, kariyer ve para eğilimlerini kısa ve anlaşılır şekilde öğren.`
        : `Learn ${signName} personality, love, career, and money tendencies in a concise format.`,
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function ZodiacSignPage({ params }: PageProps) {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const signName = profile.names[safeLocale];

  const faqs = [
    {
      q: text(safeLocale, `${signName} burcu ilişkide neye önem verir?`, `What does ${signName} value in relationships?`),
      a: profile.loveSummary[safeLocale],
    },
    {
      q: text(safeLocale, `${signName} kariyerde nasıl öne çıkar?`, `How does ${signName} stand out in career?`),
      a: profile.careerSummary[safeLocale],
    },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          { label: signName, href: `/${safeLocale}/zodiac/${safeSign}` },
        ]}
      />
      <header className="page-header">
        <h1 className="page-title">{signName}</h1>
        <div className="meta-row">
          <span className="meta-chip">{text(safeLocale, "Element", "Element")}: {profile.element[safeLocale]}</span>
          <span className="meta-chip">{text(safeLocale, "Nitelik", "Modality")}: {profile.modality[safeLocale]}</span>
        </div>
        <p className="page-copy">{profile.traitSummary[safeLocale]}</p>
      </header>

      <section className="card page-stack">
        <h2 className="section-title">{text(safeLocale, "Bu Burç İçin İçerikler", "Guides for This Sign")}</h2>
        <div className="inline-actions">
          <Link className="button--ghost" href={`/${safeLocale}/horoscope/daily/${safeSign}`}>
            {text(safeLocale, "Günlük Yorum", "Daily Horoscope")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/traits`}>
            {text(safeLocale, "Kişilik Özellikleri", "Traits")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/love`}>
            {text(safeLocale, "Aşk", "Love")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/career`}>
            {text(safeLocale, "Kariyer", "Career")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/money`}>
            {text(safeLocale, "Para", "Money")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/weekly`}>
            {text(safeLocale, "Haftalık Rehber", "Weekly Guide")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/monthly`}>
            {text(safeLocale, "Aylık Rehber", "Monthly Guide")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/yearly`}>
            {text(safeLocale, "Yıllık Rehber", "Yearly Guide")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/compatibility/${safeSign}/libra`}>
            {text(safeLocale, "Aşk Uyumu", "Love Compatibility")}
          </Link>
        </div>
      </section>

      <section className="card page-stack">
        <h2 className="section-title">{text(safeLocale, "Sık Sorulanlar", "FAQs")}</h2>
        {faqs.map((item) => (
          <article key={item.q} className="settings-item">
            <strong>{item.q}</strong>
            <span className="muted">{item.a}</span>
          </article>
        ))}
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
