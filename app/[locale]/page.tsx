import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/public/ad-slot";
import { JsonLd } from "@/components/public/json-ld";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getAllZodiacProfiles,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateStaticParams() {
  return supportedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: "/",
    title:
      safeLocale === "tr"
        ? "Astroloji Rehberleri, Burç Yorumları ve Uyum"
        : "Astrology Guides, Horoscope Insights, and Compatibility",
    description:
      safeLocale === "tr"
        ? "Günlük burç yorumları, burç özellikleri, aşk uyumu ve kariyer/para rehberleri."
        : "Daily horoscope content, zodiac personality guides, compatibility, and career/money insights.",
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function LocaleHomePage({ params }: PageProps) {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const signs = getAllZodiacProfiles();

  return (
    <div className="page-stack">
      <PublicBreadcrumbs crumbs={[{ label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` }]} />
      <section className="hero-card page-stack">
        <span className="eyebrow">{text(safeLocale, "Astrova Rehber Merkezi", "Astrova Guide Hub")}</span>
        <h1 className="page-title">
          {text(
            safeLocale,
            "Burç yorumları, uyum rehberleri ve astroloji sözlüğü",
            "Horoscope guides, compatibility insights, and astrology glossary",
          )}
        </h1>
        <p className="page-copy">
          {text(
            safeLocale,
            "Günlük, haftalık, aylık ve yıllık içeriklerle astroloji okumalarını tek merkezde keşfet.",
            "Explore daily, weekly, monthly, and yearly astrology content in one place.",
          )}
        </p>
        <div className="hero-actions">
          <Link className="button" href={`/${safeLocale}/zodiac`}>
            {text(safeLocale, "Burçları Keşfet", "Explore Zodiac")}
          </Link>
          <Link className="button--ghost" href={`/${safeLocale}/glossary`}>
            {text(safeLocale, "Astroloji Sözlüğü", "Astrology Glossary")}
          </Link>
        </div>
      </section>

      <section className="card page-stack">
        <h2 className="section-title">{text(safeLocale, "Burçlar", "Zodiac Signs")}</h2>
        <div className="settings-grid">
          {signs.map((item) => (
            <Link key={item.sign} href={`/${safeLocale}/zodiac/${item.sign}`} className="settings-item">
              <strong>{item.names[safeLocale]}</strong>
              <span className="muted">{item.traitSummary[safeLocale]}</span>
            </Link>
          ))}
        </div>
      </section>

      <AdSlot slotId="public-home-top" />
      <NewsletterForm locale={safeLocale} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: signs.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.names[safeLocale],
            url: `/${safeLocale}/zodiac/${item.sign}`,
          })),
        }}
      />
    </div>
  );
}
