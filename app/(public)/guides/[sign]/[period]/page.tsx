import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/public/ad-slot";
import { AffiliateBlock } from "@/components/public/affiliate-block";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { PremiumCta } from "@/components/public/premium-cta";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getGuideBody,
  getGuideTitle,
  type GuidePeriod,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ sign: string; period: string }> };

const guidePeriods: GuidePeriod[] = ["weekly", "monthly", "yearly"];

export async function generateStaticParams() {
  return zodiacSigns.flatMap((sign) => guidePeriods.map((period) => ({ sign, period })));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign, period } = await params;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const safePeriod = (guidePeriods.includes(period as GuidePeriod) ? period : "weekly") as GuidePeriod;
  const title = getGuideTitle("tr", safeSign, safePeriod);
  return withPublicMetadata({
    pathname: `/guides/${safeSign}/${safePeriod}`,
    title,
    description: `${title}: aşk, kariyer ve para odağı.`,
  });
}

export default async function GuideDetailPage({ params }: PageProps) {
  const { sign, period } = await params;
  if (!zodiacSigns.includes(sign as ZodiacSign)) notFound();
  const safeSign = sign as ZodiacSign;
  const safePeriod = (guidePeriods.includes(period as GuidePeriod) ? period : "weekly") as GuidePeriod;
  const title = getGuideTitle("tr", safeSign, safePeriod);
  const body = getGuideBody("tr", safeSign, safePeriod);

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Rehberler", href: `/zodiac/${safeSign}` },
          { label: title, href: `/guides/${safeSign}/${safePeriod}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">{title}</h1>
        <p className="page-copy">{body}</p>
        <p className="tiny-copy">Bu içerik bilgilendirme amaçlıdır; profesyonel tavsiye yerine geçmez.</p>
      </article>
      <div className="inline-actions">
        {guidePeriods.map((item) => (
          <Link key={item} className="button--ghost" href={`/guides/${safeSign}/${item}`}>
            {getGuideTitle("tr", safeSign, item)}
          </Link>
        ))}
      </div>
      <AdSlot slotId={`guide-${safeSign}-${safePeriod}`} />
      <PremiumCta locale="tr" />
      <AffiliateBlock locale="tr" />
      <NewsletterForm locale="tr" />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          inLanguage: "tr",
          articleBody: body,
        }}
      />
    </div>
  );
}
