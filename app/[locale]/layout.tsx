import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/public/json-ld";
import { PublicMobileMenu } from "@/components/public/public-mobile-menu";
import { publicSiteUrl } from "@/lib/config/env";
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

function t(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const { locale } = await params;
  if (!supportedLocales.includes(locale as PublicLocale)) {
    notFound();
  }
  const safeLocale = locale as PublicLocale;
  const otherLocale = safeLocale === "tr" ? "en" : "tr";

  const navItems = [
    { href: `/${safeLocale}`, label: t(safeLocale, "Ana Sayfa", "Home") },
    { href: `/${safeLocale}/zodiac`, label: t(safeLocale, "Burçlar", "Zodiac Signs") },
    { href: `/${safeLocale}/horoscope/daily/aries`, label: t(safeLocale, "Günlük Yorum", "Daily Horoscope") },
    { href: `/${safeLocale}/compatibility/aries/libra`, label: t(safeLocale, "Uyum", "Compatibility") },
    { href: `/${safeLocale}/glossary`, label: t(safeLocale, "Sözlük", "Glossary") },
  ];

  return (
    <div className="public-shell">
      <header className="public-header">
        <div className="public-container public-header__inner">
          <Link
            href={`/${safeLocale}`}
            className="brand"
            aria-label={t(safeLocale, "Ana Sayfa", "Home")}
          >
            <span className="brand__mark brand__mark--image">
              <Image src="/astrova-logo.png" alt="Astrova logo" width={42} height={42} priority />
            </span>
            <span className="brand__copy">
              <span className="brand__eyebrow">{t(safeLocale, "Astroloji", "Astrology")}</span>
              <span className="brand__title">Astrova</span>
            </span>
          </Link>

          <nav className="public-nav" aria-label={t(safeLocale, "Genel gezinme", "Main navigation")}>
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="inline-actions inline-actions--tight">
            <Link className="button--muted" href={`/${otherLocale}`} aria-label={safeLocale === "tr" ? "Switch to English" : "Türkçe'ye geç"}>
              {safeLocale === "tr" ? "EN" : "TR"}
            </Link>
            <Link className="button--ghost" href="/kayit-ol">
              {t(safeLocale, "Uygulamaya Geç", "Open App")}
            </Link>
            <PublicMobileMenu
              locale={safeLocale}
              navItems={navItems}
              appHref="/kayit-ol"
              appLabel={t(safeLocale, "Uygulamaya Geç", "Open App")}
              langHref={`/${otherLocale}`}
              langLabel={safeLocale === "tr" ? "English" : "Türkçe"}
            />
          </div>
        </div>
      </header>

      <main className="public-main">
        <div className="public-container page-stack">{children}</div>
      </main>

      <footer className="public-footer">
        <div className="public-container public-footer__grid">
          <div className="public-footer__brand">
            <Link href={`/${safeLocale}`} className="brand">
              <span className="brand__mark brand__mark--image">
                <Image src="/astrova-logo.png" alt="Astrova" width={32} height={32} />
              </span>
              <span className="brand__title">Astrova</span>
            </Link>
            <p className="tiny-copy" style={{ maxWidth: "34ch", lineHeight: "1.65" }}>
              {t(
                safeLocale,
                "Burç yorumları, uyum rehberleri ve astroloji topluluğu. İçerikler bilgilendirme amaçlıdır.",
                "Horoscope content, compatibility guides, and astrology community. Content is for informational purposes only.",
              )}
            </p>
          </div>

          <div>
            <p className="public-footer__col-title">{t(safeLocale, "Keşfet", "Explore")}</p>
            <div className="public-footer__links">
              <Link href={`/${safeLocale}/zodiac`}>{t(safeLocale, "Burç Rehberi", "Zodiac Guide")}</Link>
              <Link href={`/${safeLocale}/horoscope/daily/aries`}>{t(safeLocale, "Günlük Yorum", "Daily Horoscope")}</Link>
              <Link href={`/${safeLocale}/compatibility/aries/libra`}>{t(safeLocale, "Burç Uyumu", "Compatibility")}</Link>
              <Link href={`/${safeLocale}/glossary`}>{t(safeLocale, "Astroloji Sözlüğü", "Glossary")}</Link>
            </div>
          </div>

          <div>
            <p className="public-footer__col-title">{t(safeLocale, "Yasal", "Legal")}</p>
            <div className="public-footer__links">
              <Link href={`/${safeLocale}/privacy`}>{t(safeLocale, "Gizlilik Politikası", "Privacy Policy")}</Link>
              <Link href={`/${safeLocale}/terms`}>{t(safeLocale, "Kullanım Koşulları", "Terms")}</Link>
              <Link href={`/${safeLocale}/disclaimer`}>{t(safeLocale, "Sorumluluk Reddi", "Disclaimer")}</Link>
              <Link href={`/${safeLocale}/cookie-policy`}>{t(safeLocale, "Çerez Politikası", "Cookie Policy")}</Link>
              <Link href={`/${safeLocale}/contact`}>{t(safeLocale, "İletişim", "Contact")}</Link>
            </div>
          </div>
        </div>

        <div className="public-container" style={{ marginTop: "20px", paddingTop: "20px", borderTop: "1px solid var(--line)" }}>
          <p className="tiny-copy">
            © {new Date().getFullYear()} Astrova.{" "}
            {t(
              safeLocale,
              "Tüm içerikler bilgilendirme amaçlıdır; profesyonel tavsiye yerine geçmez.",
              "All content is for informational purposes only and does not constitute professional advice.",
            )}
          </p>
        </div>
      </footer>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Astrova",
          url: `${publicSiteUrl.replace(/\/$/, "")}/${safeLocale}`,
          inLanguage: safeLocale,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Astrova",
          url: publicSiteUrl.replace(/\/$/, ""),
          sameAs: [],
        }}
      />
    </div>
  );
}
