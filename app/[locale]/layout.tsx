import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/public/json-ld";
import { supportedLocales, type PublicLocale } from "@/lib/content/public-content";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: LayoutProps): Promise<Metadata> {
  const { locale } = await params;
  if (!supportedLocales.includes(locale as PublicLocale)) {
    return {};
  }

  return withPublicMetadata({
    locale: locale as PublicLocale,
    pathnameAfterLocale: "/",
    title: locale === "tr" ? "Astrova Astroloji Rehberleri" : "Astrova Astrology Guides",
    description:
      locale === "tr"
        ? "Günlük yorumlar, burç özellikleri, uyum ve rehber içerikleriyle Astrova astroloji merkezi."
        : "Astrova astrology hub with daily insights, zodiac traits, compatibility, and practical guides.",
  });
}

function labelForLocale(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const { locale } = await params;
  if (!supportedLocales.includes(locale as PublicLocale)) {
    notFound();
  }
  const safeLocale = locale as PublicLocale;

  return (
    <div className="public-shell">
      <header className="public-header">
        <div className="public-container public-header__inner">
          <Link
            href={`/${safeLocale}`}
            className="brand"
            aria-label={labelForLocale(safeLocale, "Ana Sayfa", "Home")}
          >
            <span className="brand__mark brand__mark--image">
              <Image src="/astrova-logo.png" alt="Astrova logo" width={42} height={42} priority />
            </span>
            <span className="brand__copy">
              <span className="brand__eyebrow">{labelForLocale(safeLocale, "Astrova Rehber", "Astrova Guides")}</span>
              <span className="brand__title">Astrova</span>
            </span>
          </Link>
          <nav className="public-nav" aria-label={labelForLocale(safeLocale, "Genel gezinme", "Public navigation")}>
            <Link href={`/${safeLocale}`}>{labelForLocale(safeLocale, "Ana Sayfa", "Home")}</Link>
            <Link href={`/${safeLocale}/zodiac`}>{labelForLocale(safeLocale, "Burçlar", "Zodiac")}</Link>
            <Link href={`/${safeLocale}/glossary`}>{labelForLocale(safeLocale, "Sözlük", "Glossary")}</Link>
            <Link href={`/${safeLocale}/about`}>{labelForLocale(safeLocale, "Hakkımızda", "About")}</Link>
          </nav>
          <div className="inline-actions inline-actions--tight">
            <Link className="button--muted" href={`/${safeLocale === "tr" ? "en" : "tr"}`}>
              {safeLocale === "tr" ? "EN" : "TR"}
            </Link>
            <Link className="button--ghost" href="/giris">
              {labelForLocale(safeLocale, "Uygulamaya Geç", "Open App")}
            </Link>
          </div>
        </div>
      </header>
      <main className="public-main">
        <div className="public-container page-stack">{children}</div>
      </main>
      <footer className="public-footer">
        <div className="public-container public-footer__grid">
          <div className="page-stack">
            <strong>Astrova</strong>
            <p className="tiny-copy">
              {labelForLocale(
                safeLocale,
                "İçerikler bilgilendirme amaçlıdır; kişisel ve finansal kararların tek kaynağı olmamalıdır.",
                "Content is for informational purposes and should not be your sole basis for personal or financial decisions.",
              )}
            </p>
          </div>
          <div className="page-stack">
            <Link href={`/${safeLocale}/privacy`}>{labelForLocale(safeLocale, "Gizlilik Politikası", "Privacy Policy")}</Link>
            <Link href={`/${safeLocale}/cookie-policy`}>{labelForLocale(safeLocale, "Çerez Politikası", "Cookie Policy")}</Link>
            <Link href={`/${safeLocale}/terms`}>{labelForLocale(safeLocale, "Kullanım Koşulları", "Terms")}</Link>
            <Link href={`/${safeLocale}/disclaimer`}>{labelForLocale(safeLocale, "Sorumluluk Reddi", "Disclaimer")}</Link>
            <Link href={`/${safeLocale}/contact`}>{labelForLocale(safeLocale, "İletişim", "Contact")}</Link>
          </div>
        </div>
      </footer>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Astrova",
          url: `https://astro-va.com/${safeLocale}`,
          inLanguage: safeLocale,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Astrova",
          url: "https://astro-va.com",
          sameAs: [],
        }}
      />
    </div>
  );
}
