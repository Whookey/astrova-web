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
    title: safeLocale === "tr" ? "Astroloji Sözlüğü — Temel Kavramlar" : "Astrology Glossary — Key Terms",
    description:
      safeLocale === "tr"
        ? "Yükselen burç, ay burcu, elementler, modaliteler ve temel astroloji kavramları."
        : "Rising sign, moon sign, elements, modalities, and core astrology terms.",
  });
}

function t(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

const termIcons: Record<string, string> = {
  "yukselen-burc": "↑",
  "ay-burcu": "🌙",
  "elementler": "✦",
  "modaliteler": "⟳",
};

export default async function GlossaryPage({ params }: PageProps) {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: t(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: t(safeLocale, "Sözlük", "Glossary"), href: `/${safeLocale}/glossary` },
        ]}
      />

      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">📖 {t(safeLocale, "Terimler", "Terms")}</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            {t(safeLocale, "Astroloji Sözlüğü", "Astrology Glossary")}
          </h1>
          <p className="pub-section__copy">
            {t(
              safeLocale,
              "Astrolojide sıkça geçen temel kavramların kısa ve anlaşılır açıklamaları.",
              "Short and clear explanations of commonly used terms in astrology.",
            )}
          </p>
        </div>

        <div className="why-grid">
          {glossaryTerms.map((term) => (
            <Link key={term.slug} href={`/${safeLocale}/glossary/${term.slug}`} className="why-card" style={{ textDecoration: "none" }}>
              <span className="why-card__icon" aria-hidden="true">
                {termIcons[term.slug] ?? "✦"}
              </span>
              <div className="why-card__body">
                <p className="why-card__title">{term.title[safeLocale]}</p>
                <p className="why-card__text">{term.description[safeLocale]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="seo-block">
        <h2>{t(safeLocale, "Astroloji Terimleri Neden Önemli?", "Why Do Astrology Terms Matter?")}</h2>
        <p>
          {t(
            safeLocale,
            "Astroloji içeriklerini daha doğru yorumlayabilmek için güneş burcu, ay burcu, yükselen burç ve elementler gibi temel kavramları bilmek faydalıdır. Bu sözlük, astroloji yolculuğuna yeni başlayanlar için kısa bir referans sunmaktadır.",
            "Understanding core terms like sun sign, moon sign, rising sign, and elements helps you interpret astrology content more accurately. This glossary offers a quick reference for those new to astrology.",
          )}
        </p>
      </section>
    </div>
  );
}
