import type { Metadata } from "next";
import Link from "next/link";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  glossaryTerms,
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
    pathnameAfterLocale: "/glossary",
    title: safeLocale === "tr" ? "Astroloji Sözlüğü" : "Astrology Glossary",
    description:
      safeLocale === "tr"
        ? "Yükselen burç, ay burcu, elementler ve temel astroloji kavramları."
        : "Rising sign, moon sign, elements, and core astrology terms.",
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function GlossaryPage({ params }: PageProps) {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Sözlük", "Glossary"), href: `/${safeLocale}/glossary` },
        ]}
      />
      <header className="page-header">
        <h1 className="page-title">{text(safeLocale, "Astroloji Sözlüğü", "Astrology Glossary")}</h1>
      </header>
      <div className="settings-grid">
        {glossaryTerms.map((term) => (
          <Link key={term.slug} href={`/${safeLocale}/glossary/${term.slug}`} className="settings-item">
            <strong>{term.title[safeLocale]}</strong>
            <span className="muted">{term.description[safeLocale]}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

