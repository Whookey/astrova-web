import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareHoroscopeCard } from "@/components/public/share-horoscope-card";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { getZodiacProfile } from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ sign: string }> };

export async function generateStaticParams() {
  return zodiacSigns.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign } = await params;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  return withPublicMetadata({
    pathname: `/horoscope/daily/${safeSign}`,
    title: `${profile.names.tr} Günlük Burç Yorumu`,
    description: `${profile.names.tr} için kısa günlük enerji, aşk, kariyer ve para odağı.`,
    imagePath: `/horoscope/daily/${safeSign}/opengraph-image`,
  });
}

const signSymbols: Record<ZodiacSign, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋",
  leo: "♌", virgo: "♍", libra: "♎", scorpio: "♏",
  sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
};

const elementClass: Record<string, string> = {
  Ateş: "element-badge--fire", Toprak: "element-badge--earth",
  Hava: "element-badge--air", Su: "element-badge--water",
};

export default async function PublicDailyHoroscopePage({ params }: PageProps) {
  const { sign } = await params;
  if (!zodiacSigns.includes(sign as ZodiacSign)) notFound();
  const safeSign = sign as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const elemClass = elementClass[profile.element.tr] ?? "element-badge--air";

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burçlar", href: "/zodiac" },
          { label: profile.names.tr, href: `/zodiac/${safeSign}` },
          { label: "Günlük", href: `/horoscope/daily/${safeSign}` },
        ]}
      />

      <header className="hero-card page-stack">
        <div className="sign-hero-header">
          <span className="sign-hero-badge" aria-hidden="true">{signSymbols[safeSign]}</span>
          <div className="sign-hero-header__copy">
            <div className="meta-row">
              <span className={`element-badge ${elemClass}`}>{profile.element.tr}</span>
              <span className="meta-chip">{profile.modality.tr}</span>
            </div>
            <h1 className="page-title">{profile.names.tr} Günlük Yorum</h1>
          </div>
        </div>
        <p className="page-copy">{profile.traitSummary.tr}</p>
      </header>

      <div className="topic-grid">
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">💛</span>Aşk & İlişkiler</p>
          <p className="topic-card__body">{profile.loveSummary.tr}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">💼</span>Kariyer & Çalışma</p>
          <p className="topic-card__body">{profile.careerSummary.tr}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">💰</span>Para & Finans</p>
          <p className="topic-card__body">{profile.moneySummary.tr}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">✦</span>Genel Enerji</p>
          <p className="topic-card__body">{profile.traitSummary.tr}</p>
        </div>
      </div>

      <section className="card page-stack">
        <span className="eyebrow">✦ Astrova</span>
        <h2 className="section-title">Kişiselleştirilmiş içerikler için uygulamaya geç</h2>
        <p className="muted">Astrova uygulamasında burç odaları, topluluk paylaşımları, mesajlar ve daha fazlası seni bekliyor.</p>
        <div className="inline-actions">
          <Link className="button" href="/kayit-ol">Ücretsiz Kayıt Ol</Link>
          <Link className="button--ghost" href="/giris">Giriş Yap</Link>
        </div>
      </section>

      <div className="inline-actions">
        <Link className="button--ghost" href={`/zodiac/${safeSign}/love`}>Aşk rehberi</Link>
        <Link className="button--ghost" href={`/zodiac/${safeSign}/career`}>Kariyer rehberi</Link>
        <Link className="button--ghost" href={`/guides/${safeSign}/weekly`}>Haftalık rehber</Link>
        <Link className="button--ghost" href={`/compatibility/${safeSign}/libra`}>Uyum rehberi</Link>
      </div>

      <ShareHoroscopeCard
        locale="tr"
        title={`${profile.names.tr} günlük yorum`}
        imagePath={`/horoscope/daily/${safeSign}/story-image`}
      />
    </div>
  );
}
