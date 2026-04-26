import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/public/ad-slot";
import { AffiliateBlock } from "@/components/public/affiliate-block";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { PremiumCta } from "@/components/public/premium-cta";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getGuideBody,
  getGuideTitle,
  getLocalizedSignName,
  supportedLocales,
  type GuidePeriod,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = {
  params: Promise<{ locale: string; sign: string; period: string }>;
};

const guidePeriods: GuidePeriod[] = ["weekly", "monthly", "yearly"];

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) =>
    zodiacSigns.flatMap((sign) => guidePeriods.map((period) => ({ locale, sign, period }))),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, sign, period } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const safePeriod = (guidePeriods.includes(period as GuidePeriod) ? period : "weekly") as GuidePeriod;

  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/guides/${safeSign}/${safePeriod}`,
    title: getGuideTitle(safeLocale, safeSign, safePeriod),
    description:
      safeLocale === "tr"
        ? `${getLocalizedSignName(safeSign, safeLocale)} için ${safePeriod} rehber: aşk, kariyer ve para odağı.`
        : `${safePeriod} guide for ${getLocalizedSignName(safeSign, safeLocale)} with love, career, and money focus.`,
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function GuideDetailPage({ params }: PageProps) {
  const { locale, sign, period } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const safePeriod = (guidePeriods.includes(period as GuidePeriod) ? period : "weekly") as GuidePeriod;
  const title = getGuideTitle(safeLocale, safeSign, safePeriod);
  const body = getGuideBody(safeLocale, safeSign, safePeriod);

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Rehberler", "Guides"), href: `/${safeLocale}/zodiac/${safeSign}` },
          { label: title, href: `/${safeLocale}/guides/${safeSign}/${safePeriod}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">{title}</h1>
        <p className="page-copy">{body}</p>
        <p className="tiny-copy">
          {text(
            safeLocale,
            "Bu içerik bilgilendirme amaçlıdır; profesyonel tavsiye yerine geçmez.",
            "This content is informational and does not replace professional advice.",
          )}
        </p>
      </article>
      <div className="inline-actions">
        {guidePeriods.map((item) => (
          <Link key={item} className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/${item}`}>
            {getGuideTitle(safeLocale, safeSign, item)}
          </Link>
        ))}
      </div>
      <AdSlot slotId={`guide-${safeSign}-${safePeriod}`} />
      <PremiumCta locale={safeLocale} />
      <AffiliateBlock locale={safeLocale} />
      <NewsletterForm locale={safeLocale} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          inLanguage: safeLocale,
          articleBody: body,
        }}
      />
    </div>
  );
}
