import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getAllZodiacProfiles,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { type ZodiacSign } from "@/lib/domain/astrova";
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
    title: safeLocale === "tr" ? "Burç Rehberi — 12 Burç" : "Zodiac Guide — 12 Signs",
    description:
      safeLocale === "tr"
        ? "12 burcun karakter, aşk, kariyer ve para eğilimlerini tek rehberde incele."
        : "Review personality, love, career, and money tendencies of all 12 zodiac signs.",
  });
}

function t(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

const signSymbols: Record<ZodiacSign, string> = {
  aries: "♈",
  taurus: "♉",
  gemini: "♊",
  cancer: "♋",
  leo: "♌",
  virgo: "♍",
  libra: "♎",
  scorpio: "♏",
  sagittarius: "♐",
  capricorn: "♑",
  aquarius: "♒",
  pisces: "♓",
};

const elementClass: Record<string, string> = {
  Ateş: "element-badge--fire",
  Fire: "element-badge--fire",
  Toprak: "element-badge--earth",
  Earth: "element-badge--earth",
  Hava: "element-badge--air",
  Air: "element-badge--air",
  Su: "element-badge--water",
  Water: "element-badge--water",
};

export default async function ZodiacIndexPage({ params }: PageProps) {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const signs = getAllZodiacProfiles();

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: t(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: t(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
        ]}
      />

      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">{t(safeLocale, "12 Burç", "12 Signs")}</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            {t(safeLocale, "Burç Rehberi", "Zodiac Guide")}
          </h1>
          <p className="pub-section__copy">
            {t(
              safeLocale,
              "Her burç için kişilik analizi, aşk ve kariyer odağı, uyum rehberi ve günlük yorum sayfalarına buradan ulaşabilirsin.",
              "Access personality analysis, love and career focus, compatibility guide, and daily horoscope for every sign.",
            )}
          </p>
        </div>

        <div className="sign-grid">
          {signs.map((item) => {
            const elementKey = item.element[safeLocale];
            const elemClass = elementClass[elementKey] ?? "element-badge--air";
            return (
              <Link
                key={item.sign}
                href={`/${safeLocale}/zodiac/${item.sign}`}
                className="sign-card"
              >
                <span className="sign-card__symbol" aria-hidden="true">
                  {signSymbols[item.sign]}
                </span>
                <p className="sign-card__name">{item.names[safeLocale]}</p>
                <span className={`element-badge ${elemClass}`}>{elementKey}</span>
                <p className="sign-card__trait">{item.traitSummary[safeLocale]}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="seo-block">
        <h2>{t(safeLocale, "Burçlar Hakkında", "About Zodiac Signs")}</h2>
        <p>
          {t(
            safeLocale,
            "Astrolojide 12 güneş burcu, doğum tarihine göre belirlenir ve kişilik eğilimlerini, ilişki dinamiklerini ve günlük enerjiyi yorumlamak için kullanılır. Her burç bir elemente (ateş, toprak, hava, su) ve bir modaliteye (öncü, sabit, değişken) aittir.",
            "In astrology, 12 sun signs are determined by birth date and used to interpret personality tendencies, relationship dynamics, and daily energy. Each sign belongs to an element (fire, earth, air, water) and a modality (cardinal, fixed, mutable).",
          )}
        </p>
        <p>
          {t(
            safeLocale,
            "Bu rehberlerdeki içerikler bilgilendirme amaçlıdır. Astroloji bir farkındalık çerçevesi sunar; kesin tahminler içermez.",
            "Content in these guides is informational. Astrology offers a framework for awareness — not definitive predictions.",
          )}
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: t(safeLocale, "Burç Rehberi", "Zodiac Guide"),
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
