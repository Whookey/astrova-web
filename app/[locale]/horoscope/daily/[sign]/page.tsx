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

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function PublicDailyHoroscopePage({ params }: PageProps) {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const signName = profile.names[safeLocale];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          { label: signName, href: `/${safeLocale}/zodiac/${safeSign}` },
          { label: text(safeLocale, "Günlük", "Daily"), href: `/${safeLocale}/horoscope/daily/${safeSign}` },
        ]}
      />
      <header className="page-header">
        <h1 className="page-title">
          {text(safeLocale, `${signName} Günlük Yorum`, `${signName} Daily Horoscope`)}
        </h1>
        <p className="page-copy">{profile.traitSummary[safeLocale]}</p>
      </header>

      <section className="card page-stack">
        <h2 className="section-title">{text(safeLocale, "Bugün için odak", "Today's focus")}</h2>
        <p className="page-copy">{profile.loveSummary[safeLocale]}</p>
        <p className="page-copy">{profile.careerSummary[safeLocale]}</p>
        <p className="page-copy">{profile.moneySummary[safeLocale]}</p>
      </section>

      <section className="card page-stack">
        <h2 className="section-title">{text(safeLocale, "Astrova ile devam et", "Continue with Astrova")}</h2>
        <div className="inline-actions">
          <Link className="button" href={`/kayit-ol?next=/profil/ayarlar`}>
            {text(safeLocale, "Burcunu Kaydet", "Save Your Zodiac")}
          </Link>
          <Link className="button--ghost" href={`/giris?next=/analiz`}>
            {text(safeLocale, "Detaylı Analiz Al", "Get Detailed Analysis")}
          </Link>
          <Link className="button--ghost" href={`/giris?next=/odalar/${safeSign}`}>
            {text(safeLocale, "Burç Odana Katıl", "Join Zodiac Room")}
          </Link>
        </div>
      </section>

      <div className="inline-actions">
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/love`}>
          {text(safeLocale, "Aşk rehberi", "Love guide")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/career`}>
          {text(safeLocale, "Kariyer rehberi", "Career guide")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/money`}>
          {text(safeLocale, "Para rehberi", "Money guide")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/guides/${safeSign}/weekly`}>
          {text(safeLocale, "Haftalık rehbere geç", "Open weekly guide")}
        </Link>
        <Link className="button--ghost" href={`/${safeLocale}/compatibility/${safeSign}/libra`}>
          {text(safeLocale, "Uyum içeriklerini gör", "Explore compatibility")}
        </Link>
      </div>

      <ShareHoroscopeCard
        locale={safeLocale}
        title={text(safeLocale, `${signName} günlük yorum`, `${signName} daily horoscope`)}
        imagePath={`/${safeLocale}/horoscope/daily/${safeSign}/story-image`}
      />
    </div>
  );
}
