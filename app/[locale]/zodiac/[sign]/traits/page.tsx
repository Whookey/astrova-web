import type { Metadata } from "next";
import Link from "next/link";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getLocalizedSignName,
  getZodiacProfile,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ locale: string; sign: string }> };

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) => zodiacSigns.map((sign) => ({ locale, sign })));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const signName = getLocalizedSignName(safeSign, safeLocale);
  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/zodiac/${safeSign}/traits`,
    title: safeLocale === "tr" ? `${signName} Kişilik Özellikleri` : `${signName} Personality Traits`,
    description:
      safeLocale === "tr"
        ? `${signName} burcunun güçlü yanları, ilişki dili ve günlük hayata yansıyan eğilimleri.`
        : `${signName} strengths, communication style, and practical day-to-day tendencies.`,
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function TraitsPage({ params }: PageProps) {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const signName = profile.names[safeLocale];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          { label: signName, href: `/${safeLocale}/zodiac/${safeSign}` },
          { label: text(safeLocale, "Kişilik", "Traits"), href: `/${safeLocale}/zodiac/${safeSign}/traits` },
        ]}
      />
      <header className="page-header">
        <h1 className="page-title">
          {text(safeLocale, `${signName} Kişilik Özellikleri`, `${signName} Personality Traits`)}
        </h1>
      </header>
      <section className="card page-stack">
        <p className="page-copy">{profile.traitSummary[safeLocale]}</p>
        <p className="page-copy">{profile.loveSummary[safeLocale]}</p>
        <p className="page-copy">{profile.careerSummary[safeLocale]}</p>
        <p className="tiny-copy">
          {text(
            safeLocale,
            "Not: Astroloji içerikleri yön gösterici olabilir; önemli kararları tek başına belirlememelidir.",
            "Note: Astrology content can be guiding, but it should not be your sole basis for major decisions.",
          )}
        </p>
      </section>
      <div className="inline-actions">
        <Link className="button--ghost" href={`/${safeLocale}/horoscope/daily/${safeSign}`}>
          {text(safeLocale, "Günlük yoruma geç", "Read daily horoscope")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/compatibility/${safeSign}/libra`}>
          {text(safeLocale, "Uyum rehberini aç", "Open compatibility guide")}
        </Link>
      </div>
    </div>
  );
}

