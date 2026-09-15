import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ui/ad-slot";
import { publicAdSlotArticle } from "@/lib/config/env";
import { NewsletterSignup } from "@/components/public/newsletter-signup";
import { ToolLinks } from "@/components/public/tool-links";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  isZodiacSign,
  signDateRangeTr,
  signElement,
  signNameTr,
  signRuler,
  signSymbol,
  elementTr,
  elementClassName,
} from "@/lib/content/astro-basics";
import { formatDateKeyTr } from "@/lib/content/daily-horoscope-content";
import { getPublicDailyHoroscope } from "@/lib/queries/astrology";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";
import { getDateKey } from "@/lib/time/date-key";
import { ReportCta } from "@/components/public/report-cta";
import { HizliBaslangic } from "@/components/public/hizli-baslangic";

type PageProps = { params: Promise<{ sign: string }> };

// Rebuild hourly so a page fetched at 00:05 doesn't serve yesterday's date.
export const revalidate = 3600;

// Listedeki parametreler burcun/konunun tamami; disinda kalan bir deger
// gecerli bir sayfa degil. dynamicParams acikken Next bunlari istek aninda
// uretmeye calisiyordu: sayfa notFound() cagirsa bile yanit 200 donuyor ve
// arama motoru bunu "soft 404" olarak sayiyordu. Kapali olunca Next listede
// olmayan her parametreye render'a hic girmeden gercek 404 veriyor.
export const dynamicParams = false;

export function generateStaticParams() {
  return zodiacSigns.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign } = await params;
  if (!isZodiacSign(sign)) return {};
  const name = signNameTr[sign];
  const dateKey = getDateKey();

  return withPublicMetadata({
    pathname: `/horoscope/daily/${sign}`,
    title: `${name} Burcu Günlük Yorum — ${formatDateKeyTr(dateKey)}`,
    description: `${name} burcu için bugünün aşk, kariyer, para ve enerji yorumu. ${name} burcunun günlük şanslı sayısı, rengi ve uyumlu burcu.`,
  });
}

export default async function DailyHoroscopePage({ params }: PageProps) {
  const { sign } = await params;
  if (!isZodiacSign(sign)) notFound();

  const safeSign: ZodiacSign = sign;
  const dateKey = getDateKey();
  const content = await getPublicDailyHoroscope(safeSign, dateKey);
  const name = signNameTr[safeSign];
  const element = signElement[safeSign];
  const otherSigns = zodiacSigns.filter((item) => item !== safeSign);

  const faqs = [
    {
      question: `${name} burcu bugün nasıl bir gün geçirecek?`,
      answer: content.summary,
    },
    {
      question: `${name} burcunun tarihleri nedir?`,
      answer: `${name} burcu ${signDateRangeTr[safeSign]} tarihleri arasında doğanları kapsar. Yönetici gezegeni ${signRuler[safeSign]}, elementi ${elementTr[element]}'tir.`,
    },
    {
      question: `${name} burcu bugün hangi burçla uyumlu?`,
      answer: `Bugünün enerjisinde ${name} burcu en çok ${signNameTr[content.compatibleSign]} burcuyla uyumlu. İki burcun aşk, iletişim ve uzun vadeli ilişki uyumunu Astrova burç uyumu sayfasından detaylı okuyabilirsin.`,
    },
    {
      question: "Günlük burç yorumları ne sıklıkla güncelleniyor?",
      answer:
        "Astrova'daki günlük yorumlar her gün Türkiye saatiyle gece yenilenir. Sayfayı ertesi gün tekrar açtığında o güne ait yeni yorumu görürsün.",
    },
  ];

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burç Yorumları", href: "/horoscope" },
          { label: `${name} Günlük`, href: `/horoscope/daily/${safeSign}` },
        ]}
      />

      <header className="hero-card page-stack">
        <div className="sign-hero-header">
          <span className="sign-hero-badge" aria-hidden="true">{signSymbol[safeSign]}</span>
          <div className="sign-hero-header__copy">
            <div className="meta-row">
              <span className={`element-badge ${elementClassName[element]}`}>{elementTr[element]}</span>
              <span className="meta-chip">{signDateRangeTr[safeSign]}</span>
            </div>
            <h1 className="page-title">{name} Burcu Günlük Yorum</h1>
            <p className="tiny-copy">{formatDateKeyTr(dateKey)}</p>
          </div>
        </div>
        <p className="page-copy">{content.summary}</p>
      </header>

      {/* En cok Reels trafigi bu sayfa turune iniyor. Ziyaretci burcunun
          gununu okumaya geldi; okudugu metin o burctaki herkes icin ayni.
          Ucretsiz haritasi ise yalnizca onun -- ve uc alan uzakta. */}
      <HizliBaslangic
        cumle={`Bu yorum bütün ${name} burçları için aynı. Doğum tarihini, saatini ve şehrini gir; sana özel haritanı ücretsiz çıkar.`}
        eylem="Doğum Haritamı Ücretsiz Çıkar"
        href="/dogum-haritasi"
      />

      <section className="lucky-strip" aria-label="Günün öne çıkanları">
        <div className="lucky-strip__item">
          <span className="lucky-strip__label">Şanslı sayı</span>
          <strong className="lucky-strip__value">{content.luckyNumber}</strong>
        </div>
        <div className="lucky-strip__item">
          <span className="lucky-strip__label">Şanslı renk</span>
          <strong className="lucky-strip__value">{content.luckyColor}</strong>
        </div>
        <div className="lucky-strip__item">
          <span className="lucky-strip__label">Verimli saat</span>
          <strong className="lucky-strip__value">{content.luckyTime}</strong>
        </div>
        <div className="lucky-strip__item">
          <span className="lucky-strip__label">Ruh hâli</span>
          <strong className="lucky-strip__value">{content.mood}</strong>
        </div>
        <Link
          className="lucky-strip__item lucky-strip__item--link"
          href={`/compatibility/${safeSign}/${content.compatibleSign}`}
        >
          <span className="lucky-strip__label">Uyumlu burç</span>
          <strong className="lucky-strip__value">{signNameTr[content.compatibleSign]}</strong>
        </Link>
      </section>

      {content.sections.map((section) => (
        <section key={section.key} className="card page-stack">
          <h2 className="section-title">{section.heading}</h2>
          <p className="page-copy">{section.body}</p>
        </section>
      ))}

      <section className="card page-stack">
        <h2 className="section-title">Günün tavsiyesi</h2>
        <p className="page-copy">{content.advice}</p>
      </section>

      {/* Sayfanın tek birincil çağrısı, okunan içeriğin hemen altında.
          Reklam kutusu buradaydı ve çağrı ile devamı arasına giriyordu;
          ikincil gezinmenin içine alındı. */}
      <ReportCta signName={name} />

      <NewsletterSignup source="daily" zodiacSign={sign} />

      <section className="pub-section">
        <h2 className="section-title">Diğer burçların bugünkü yorumu</h2>
        <div className="chip-grid">
          {otherSigns.map((item) => (
            <Link key={item} className="chip-link" href={`/horoscope/daily/${item}`}>
              <span aria-hidden="true">{signSymbol[item]}</span> {signNameTr[item]}
            </Link>
          ))}
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">{name} burcu için diğer rehberler</h2>
        <div className="chip-grid">
          <Link className="chip-link" href={`/zodiac/${safeSign}`}>Burç Özellikleri</Link>
          <Link className="chip-link" href={`/zodiac/${safeSign}/love`}>Aşk Rehberi</Link>
          <Link className="chip-link" href={`/zodiac/${safeSign}/career`}>Kariyer Rehberi</Link>
          <Link className="chip-link" href={`/guides/${safeSign}/weekly`}>Haftalık Rehber</Link>
          <Link className="chip-link" href={`/guides/${safeSign}/monthly`}>Aylık Rehber</Link>
          <Link className="chip-link" href={`/compatibility/${safeSign}`}>Uyum Tablosu</Link>
        </div>
      </section>

      <AdSlot slot={publicAdSlotArticle} className="ad-slot--inline" />

      <FaqBlock faqs={faqs} />

      <section className="seo-block">
        <h2>{name} Burcu Günlük Yorum Hakkında</h2>
        <p>
          {name} burcu ({signDateRangeTr[safeSign]}), {elementTr[element]} elementine ait ve{" "}
          {signRuler[safeSign]} tarafından yönetilen bir burçtur. Günlük burç yorumları, o günün
          gezegen konumlarının burcun temel eğilimleriyle nasıl etkileşime girdiğini yorumlar.
        </p>
        <p>
          Bu sayfadaki yorumlar bilgilendirme ve eğlence amaçlıdır. Astroloji, kesin tahmin sunan bir
          yöntem değil; günü farklı bir açıdan düşünmeye yarayan bir çerçevedir. Sağlık, hukuk ve
          finans gibi konularda profesyonel destek almanın yerini tutmaz.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: content.headline,
          datePublished: dateKey,
          dateModified: dateKey,
          inLanguage: "tr",
          articleSection: "Astroloji",
          about: { "@type": "Thing", name: `${name} Burcu` },
          publisher: { "@type": "Organization", name: "Astrova" },
        }}
      />
      <ToolLinks />

    </div>
  );
}
