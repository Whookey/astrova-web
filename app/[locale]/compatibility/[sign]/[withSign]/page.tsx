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

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function CompatibilityPage({ params }: PageProps) {
  const { locale, sign, withSign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const left = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const right = (zodiacSigns.includes(withSign as ZodiacSign) ? withSign : "libra") as ZodiacSign;

  const leftProfile = getZodiacProfile(left);
  const rightProfile = getZodiacProfile(right);
  const leftName = leftProfile.names[safeLocale];
  const rightName = rightProfile.names[safeLocale];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          { label: text(safeLocale, "Uyum", "Compatibility"), href: `/${safeLocale}/compatibility/${left}/${right}` },
        ]}
      />
      <header className="page-header">
        <h1 className="page-title">
          {text(
            safeLocale,
            `${leftName} & ${rightName} Uyumu`,
            `${leftName} & ${rightName} Compatibility`,
          )}
        </h1>
      </header>
      <section className="card page-stack">
        <p className="page-copy">{leftProfile.loveSummary[safeLocale]}</p>
        <p className="page-copy">{rightProfile.loveSummary[safeLocale]}</p>
        <p className="page-copy">
          {text(
            safeLocale,
            "İlişkide net beklenti, düzenli iletişim ve ortak hedef belirlemek uyumu güçlendirir.",
            "Clear expectations, regular communication, and shared goals usually improve compatibility.",
          )}
        </p>
      </section>
      <div className="inline-actions">
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${left}`}>
          {text(safeLocale, `${leftName} rehberi`, `${leftName} guide`)}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${right}`}>
          {text(safeLocale, `${rightName} rehberi`, `${rightName} guide`)}
        </Link>
      </div>
    </div>
  );
}

