import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/public/json-ld";
import { NewsletterSignup } from "@/components/public/newsletter-signup";
import { ToolLinks } from "@/components/public/tool-links";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { getZodiacProfile } from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";
import { ReportCta } from "@/components/public/report-cta";

type PageProps = { params: Promise<{ sign: string }> };

// Listedeki parametreler burcun/konunun tamami; disinda kalan bir deger
// gecerli bir sayfa degil. dynamicParams acikken Next bunlari istek aninda
// uretmeye calisiyordu: sayfa notFound() cagirsa bile yanit 200 donuyor ve
// arama motoru bunu "soft 404" olarak sayiyordu. Kapali olunca Next listede
// olmayan her parametreye render'a hic girmeden gercek 404 veriyor.
export const dynamicParams = false;

export async function generateStaticParams() {
  return zodiacSigns.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign } = await params;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  return withPublicMetadata({
    pathname: `/zodiac/${safeSign}`,
    title: `${profile.names.tr} Burcu — Kişilik, Aşk ve Kariyer`,
    description: `${profile.names.tr} burcunun karakter, aşk, kariyer ve para eğilimlerini kısa ve anlaşılır şekilde öğren.`,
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

export default async function ZodiacSignPage({ params }: PageProps) {
  const { sign } = await params;
  if (!zodiacSigns.includes(sign as ZodiacSign)) notFound();
  const safeSign = sign as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const elemClass = elementClass[profile.element.tr] ?? "element-badge--air";

  const faqs = [
    { q: `${profile.names.tr} burcu ilişkide neye önem verir?`, a: profile.loveSummary.tr },
    { q: `${profile.names.tr} kariyerde nasıl öne çıkar?`, a: profile.careerSummary.tr },
    { q: `${profile.names.tr} parayı nasıl yönetir?`, a: profile.moneySummary.tr },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burçlar", href: "/zodiac" },
          { label: profile.names.tr, href: `/zodiac/${safeSign}` },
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
            <h1 className="page-title">{profile.names.tr}</h1>
          </div>
        </div>
        <p className="page-copy">{profile.traitSummary.tr}</p>
        <div className="hero-actions">
          <Link className="button" href={`/horoscope/daily/${safeSign}`}>Günlük Yorum</Link>
          <Link className="button--ghost" href={`/compatibility/${safeSign}`}>Uyum Rehberi</Link>
        </div>
      </header>

      <div className="topic-grid">
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">💛</span>Aşk & İlişkiler</p>
          <p className="topic-card__body">{profile.loveSummary.tr}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">💼</span>Kariyer</p>
          <p className="topic-card__body">{profile.careerSummary.tr}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">💰</span>Para & Finans</p>
          <p className="topic-card__body">{profile.moneySummary.tr}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">✦</span>Genel Karakter</p>
          <p className="topic-card__body">{profile.traitSummary.tr}</p>
        </div>
      </div>

      <ReportCta signName={profile.names.tr} />

      <section className="card page-stack">
        <h2 className="section-title">Bu Burç İçin Rehberler</h2>
        <div className="inline-actions">
          <Link className="button--ghost" href={`/zodiac/${safeSign}/traits`}>Kişilik Özellikleri</Link>
          <Link className="button--ghost" href={`/zodiac/${safeSign}/love`}>Aşk</Link>
          <Link className="button--ghost" href={`/zodiac/${safeSign}/career`}>Kariyer</Link>
          <Link className="button--ghost" href={`/zodiac/${safeSign}/money`}>Para</Link>
          <Link className="button--ghost" href={`/guides/${safeSign}/weekly`}>Haftalık Rehber</Link>
          <Link className="button--ghost" href={`/guides/${safeSign}/monthly`}>Aylık Rehber</Link>
          <Link className="button--ghost" href={`/guides/${safeSign}/yearly`}>Yıllık Rehber</Link>
        </div>
      </section>

      <section className="card page-stack">
        <h2 className="section-title">Sık Sorulanlar</h2>
        <div className="page-stack" style={{ gap: "10px" }}>
          {faqs.map((item) => (
            <article key={item.q} className="settings-item">
              <strong>{item.q}</strong>
              <span className="muted">{item.a}</span>
            </article>
          ))}
        </div>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }}
      />
      <NewsletterSignup source="zodiac" />

      <ToolLinks />

    </div>
  );
}
