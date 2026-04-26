import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getAllZodiacProfiles,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateStaticParams() {
  return supportedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: "/zodiac",
    title: safeLocale === "tr" ? "Burç Özellikleri Rehberi" : "Zodiac Personality Guide",
    description:
      safeLocale === "tr"
        ? "12 burcun karakter, aşk, kariyer ve para eğilimlerini tek rehberde incele."
        : "Review personality, love, career, and money tendencies of all 12 zodiac signs.",
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function ZodiacIndexPage({ params }: PageProps) {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const signs = getAllZodiacProfiles();

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
        ]}
      />
      <header className="page-header">
        <h1 className="page-title">{text(safeLocale, "Burç Rehberi", "Zodiac Guide")}</h1>
        <p className="page-copy">
          {text(
            safeLocale,
            "Her burç için karakter, uyum, kariyer ve para içeriklerine buradan geçebilirsin.",
            "Access personality, compatibility, career, and money content for each sign.",
          )}
        </p>
      </header>
      <div className="settings-grid">
        {signs.map((item) => (
          <Link key={item.sign} href={`/${safeLocale}/zodiac/${item.sign}`} className="settings-item">
            <strong>{item.names[safeLocale]}</strong>
            <span className="muted">{item.traitSummary[safeLocale]}</span>
          </Link>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: text(safeLocale, "Burç Rehberi", "Zodiac Guide"),
          hasPart: signs.map((item) => ({
            "@type": "Article",
            name: item.names[safeLocale],
            url: `/${safeLocale}/zodiac/${item.sign}`,
          })),
        }}
      />
    </div>
  );
}
