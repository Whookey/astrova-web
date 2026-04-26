import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getLegalPage,
  legalPageSlugs,
  type LegalSlug,
} from "@/lib/content/legal-pages";
import { supportedLocales, type PublicLocale } from "@/lib/content/public-content";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = {
  params: Promise<{ locale: string; legalSlug: string }>;
};

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) =>
    legalPageSlugs.map((legalSlug) => ({ locale, legalSlug })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, legalSlug } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  if (!legalPageSlugs.includes(legalSlug as LegalSlug)) {
    return {};
  }

  const page = getLegalPage(legalSlug as LegalSlug);
  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/${legalSlug}`,
    title: page.title[safeLocale],
    description: page.body[safeLocale][0] ?? page.title[safeLocale],
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function LegalPage({ params }: PageProps) {
  const { locale, legalSlug } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  if (!legalPageSlugs.includes(legalSlug as LegalSlug)) {
    notFound();
  }

  const page = getLegalPage(legalSlug as LegalSlug);

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: page.title[safeLocale], href: `/${safeLocale}/${legalSlug}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">{page.title[safeLocale]}</h1>
        {page.body[safeLocale].map((paragraph) => (
          <p key={paragraph} className="page-copy">
            {paragraph}
          </p>
        ))}
      </article>
    </div>
  );
}

