import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  glossaryTerms,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ locale: string; term: string }> };

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) =>
    glossaryTerms.map((term) => ({ locale, term: term.slug })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, term } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const item = glossaryTerms.find((entry) => entry.slug === term);
  if (!item) {
    return {};
  }

  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/glossary/${item.slug}`,
    title: item.title[safeLocale],
    description: item.description[safeLocale],
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function GlossaryTermPage({ params }: PageProps) {
  const { locale, term } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const item = glossaryTerms.find((entry) => entry.slug === term);
  if (!item) {
    notFound();
  }

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Sözlük", "Glossary"), href: `/${safeLocale}/glossary` },
          { label: item.title[safeLocale], href: `/${safeLocale}/glossary/${item.slug}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">{item.title[safeLocale]}</h1>
        <p className="page-copy">{item.description[safeLocale]}</p>
      </article>
    </div>
  );
}

