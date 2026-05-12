import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { getCompatibleSigns } from "@/lib/astrology/compatibility";
import { getZodiacProfile } from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ sign: string; withSign: string }> };

export async function generateStaticParams() {
  return zodiacSigns.flatMap((sign) => zodiacSigns.map((withSign) => ({ sign, withSign })));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign, withSign } = await params;
  const left = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const right = (zodiacSigns.includes(withSign as ZodiacSign) ? withSign : "libra") as ZodiacSign;
  const lp = getZodiacProfile(left);
  const rp = getZodiacProfile(right);
  return withPublicMetadata({
    pathname: `/compatibility/${left}/${right}`,
    title: `${lp.names.tr} ve ${rp.names.tr} Uyumu`,
    description: "İlişki dinamiği, iletişim tarzı ve birlikte büyüme alanları için kısa uyum rehberi.",
  });
}

const signSymbols: Record<ZodiacSign, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋",
  leo: "♌", virgo: "♍", libra: "♎", scorpio: "♏",
  sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
};

export default async function CompatibilityPage({ params }: PageProps) {
  const { sign, withSign } = await params;
  if (!zodiacSigns.includes(sign as ZodiacSign)) notFound();
  if (!zodiacSigns.includes(withSign as ZodiacSign)) notFound();
  const left = sign as ZodiacSign;
  const right = withSign as ZodiacSign;

  const lp = getZodiacProfile(left);
  const rp = getZodiacProfile(right);
  const leftCompatibles = getCompatibleSigns(left);
  const rightCompatibles = getCompatibleSigns(right);
  const mutualEntry = leftCompatibles.find((e) => e.sign === right);
  const reverseEntry = rightCompatibles.find((e) => e.sign === left);
  const score = mutualEntry?.score ?? reverseEntry?.score ?? null;
  const dynamicText = mutualEntry?.reason ?? "Bu iki burç birbirinden farklı enerjiler taşır. Farklılıkları güce dönüştürmek için açık iletişim ve saygı temel taşlardır.";

  const faqs = [
    { q: `${lp.names.tr} ve ${rp.names.tr} birbirine uyumlu mu?`, a: dynamicText },
    { q: `${lp.names.tr} ilişkide ne arar?`, a: lp.loveSummary.tr },
    { q: `${rp.names.tr} ilişkide ne arar?`, a: rp.loveSummary.tr },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burçlar", href: "/zodiac" },
          { label: "Uyum", href: `/compatibility/${left}/${right}` },
        ]}
      />

      <header className="hero-card page-stack">
        <div className="signs-pair">
          <span className="signs-pair__symbol" aria-hidden="true">{signSymbols[left]}</span>
          <span className="signs-pair__sep">&</span>
          <span className="signs-pair__symbol" aria-hidden="true">{signSymbols[right]}</span>
        </div>
        <h1 className="page-title">{lp.names.tr} & {rp.names.tr} Uyumu</h1>
        {score !== null && (
          <div className="compat-score-block">
            <div className="compat-score-ring" aria-label={`${score}%`}>{score}%</div>
            <div className="compat-score-body">
              <p className="compat-score-label">Uyum Puanı</p>
              <p className="compat-score-note">Bu puan genel burç dinamiğini özetler; ilişki sonucunu garantilemez.</p>
            </div>
          </div>
        )}
      </header>

      <section className="card page-stack">
        <h2 className="section-title">İlişki Dinamiği</h2>
        <p className="page-copy">{dynamicText}</p>
        <p className="page-copy">Net beklentiler, düzenli iletişim ve ortak hedefler her burç çiftinde uyumu güçlendirir.</p>
      </section>

      <div className="topic-grid">
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">{signSymbols[left]}</span>{lp.names.tr}</p>
          <p className="topic-card__body">{lp.loveSummary.tr}</p>
        </div>
        <div className="topic-card">
          <p className="topic-card__label"><span aria-hidden="true">{signSymbols[right]}</span>{rp.names.tr}</p>
          <p className="topic-card__body">{rp.loveSummary.tr}</p>
        </div>
      </div>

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

      <div className="inline-actions">
        <Link className="button--ghost" href={`/zodiac/${left}`}>{lp.names.tr} rehberi</Link>
        <Link className="button--ghost" href={`/zodiac/${right}`}>{rp.names.tr} rehberi</Link>
        <Link className="button--ghost" href={`/horoscope/daily/${left}`}>{lp.names.tr} günlük</Link>
        <Link className="button--ghost" href={`/horoscope/daily/${right}`}>{rp.names.tr} günlük</Link>
      </div>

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
    </div>
  );
}
