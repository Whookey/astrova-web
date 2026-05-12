import type { Metadata } from "next";
import Link from "next/link";
import { ShareHoroscopeCard } from "@/components/public/share-horoscope-card";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getLocalizedSignName,
  getZodiacProfile,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = {
  params: Promise<{ locale: string; sign: string }>;
};

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) => zodiacSigns.map((sign) => ({ locale, sign })));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const signName = getLocalizedSignName(safeSign, safeLocale);
  const imagePath = `/${safeLocale}/horoscope/daily/${safeSign}/opengraph-image`;
  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/horoscope/daily/${safeSign}`,
    title: safeLocale === "tr" ? `${signName} Günlük Burç Yorumu` : `${signName} Daily Horoscope`,
    description:
      safeLocale === "tr"
        ? `${signName} için kısa günlük enerji, aşk, kariyer ve para odağı.`
        : `Short daily insight for ${signName}: mood, love, career, and money focus.`,
    imagePath,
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

export default async function PublicDailyHoroscopePage({ params }: PageProps) {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const signName = profile.names[safeLocale];
  const elementKey = profile.element[safeLocale];
  const elemClass = elementClass[elementKey] ?? "element-badge--air";

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: t(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: t(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          { label: signName, href: `/${safeLocale}/zodiac/${safeSign}` },
          { label: t(safeLocale, "Günlük", "Daily"), href: `/${safeLocale}/horoscope/daily/${safeSign}` },
        ]}
      />

      {/* Sign header */}
      <header className="hero-card page-stack">
        <div className="sign-hero-header">
          <span className="sign-hero-badge" aria-hidden="true">
            {signSymbols[safeSign]}
          </span>
          <div className="sign-hero-header__copy">
            <div className="meta-row">
              <span className={`element-badge ${elemClass}`}>{elementKey}</span>
              <span className="meta-chip">{profile.modality[safeLocale]}</span>
            </div>
            <h1 className="page-title">
              {t(safeLocale, `${signName} Günlük Yorum`, `${signName} Daily Horoscope`)}
            </h1>
          </div>
        </div>
        <p className="page-copy">{profile.traitSummary[safeLocale]}</p>
      </header>

      {/* Daily topic cards */}
      <div className="topic-grid">
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">💛</span>
            {t(safeLocale, "Aşk & İlişkiler", "Love & Relationships")}
          </p>
          <p className="topic-card__body">{profile.loveSummary[safeLocale]}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">💼</span>
            {t(safeLocale, "Kariyer & Çalışma", "Career & Work")}
          </p>
          <p className="topic-card__body">{profile.careerSummary[safeLocale]}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">💰</span>
            {t(safeLocale, "Para & Finans", "Money & Finance")}
          </p>
          <p className="topic-card__body">{profile.moneySummary[safeLocale]}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label">
            <span aria-hidden="true">✦</span>
            {t(safeLocale, "Genel Enerji", "General Energy")}
          </p>
          <p className="topic-card__body">{profile.traitSummary[safeLocale]}</p>
        </div>
      </div>

      {/* App CTA */}
      <section className="card page-stack">
        <span className="eyebrow">✦ Astrova</span>
        <h2 className="section-title">
          {t(safeLocale, "Kişiselleştirilmiş içerikler için uygulamaya geç", "Get personalized content in the app")}
        </h2>
        <p className="muted">
          {t(
            safeLocale,
            "Astrova uygulamasında burç odaları, topluluk paylaşımları, mesajlar ve daha fazlası seni bekliyor.",
            "Zodiac rooms, community posts, messages, and more are waiting for you in the Astrova app.",
          )}
        </p>
        <div className="inline-actions">
          <Link className="button" href="/kayit-ol">
            {t(safeLocale, "Ücretsiz Kayıt Ol", "Sign Up Free")}
          </Link>
          <Link className="button--ghost" href="/giris">
            {t(safeLocale, "Giriş Yap", "Sign In")}
          </Link>
        </div>
      </section>

      {/* Related links */}
      <div className="inline-actions">
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/love`}>
          {t(safeLocale, "Aşk rehberi", "Love guide")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/career`}>
          {t(safeLocale, "Kariyer rehberi", "Career guide")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/weekly`}>
          {t(safeLocale, "Haftalık rehber", "Weekly guide")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/compatibility/${safeSign}/libra`}>
          {t(safeLocale, "Uyum rehberi", "Compatibility guide")}
        </Link>
      </div>

      <ShareHoroscopeCard
        locale={safeLocale}
        title={t(safeLocale, `${signName} günlük yorum`, `${signName} daily horoscope`)}
        imagePath={`/${safeLocale}/horoscope/daily/${safeSign}/story-image`}
      />
    </div>
  );
}
