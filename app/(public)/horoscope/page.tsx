import { ReportCta } from "@/components/public/report-cta";
import { ToolLinks } from "@/components/public/tool-links";
import type { Metadata } from "next";
import Link from "next/link";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  elementClassName,
  elementTr,
  signDateRangeTr,
  signElement,
  signNameTr,
  signSymbol,
} from "@/lib/content/astro-basics";
import { formatDateKeyTr } from "@/lib/content/daily-horoscope-content";
import { zodiacSigns } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";
import { getDateKey } from "@/lib/time/date-key";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const dateKey = getDateKey();
  return withPublicMetadata({
    pathname: "/horoscope",
    title: `Günlük Burç Yorumları — ${formatDateKeyTr(dateKey)}`,
    description:
      "12 burcun bugünkü yorumu tek sayfada. Aşk, kariyer, para ve enerji başlıklarıyla günlük burç yorumlarını oku.",
    ogType: "website",
  });
}

const faqs = [
  {
    question: "Günlük burç yorumu nedir?",
    answer:
      "Günlük burç yorumu, o gün gökyüzündeki gezegen konumlarının her burcun temel karakter eğilimleriyle nasıl etkileştiğini anlatan kısa bir yorumdur. Aşk, kariyer, para ve enerji gibi başlıklarda günün öne çıkan temasını özetler.",
  },
  {
    question: "Burcumu nasıl öğrenirim?",
    answer:
      "Güneş burcun doğum tarihine göre belirlenir. Doğum tarihini girerek burcunu saniyeler içinde öğrenmek için Astrova burç hesaplama aracını kullanabilirsin.",
  },
  {
    question: "Yorumlar her gün değişiyor mu?",
    answer:
      "Evet. Yorumlar her gün Türkiye saatiyle yenilenir; ertesi gün sayfayı açtığında o güne ait yeni yorumu görürsün.",
  },
  {
    question: "Yükselen burç günlük yorumu etkiler mi?",
    answer:
      "Birçok astrolog günlük yorumu hem güneş burcu hem de yükselen burç için okumayı önerir. Yükselen burcunu bilmiyorsan doğum tarihi, saati ve yerini kullanan yükselen burç hesaplama aracımızla öğrenebilirsin.",
  },
];

export default function HoroscopeHubPage() {
  const dateKey = getDateKey();

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burç Yorumları", href: "/horoscope" },
        ]}
      />

      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">{formatDateKeyTr(dateKey)}</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            Günlük Burç Yorumları
          </h1>
          <p className="pub-section__copy">
            12 burcun bugünkü yorumu aşağıda. Burcunu seç; aşk, kariyer, para ve enerji başlıklarında
            günün öne çıkan temasını, şanslı sayını ve uyumlu burcunu gör.
          </p>
        </div>

        <div className="sign-grid">
          {zodiacSigns.map((sign) => {
            const element = signElement[sign];
            return (
              <Link key={sign} href={`/horoscope/daily/${sign}`} className="sign-card">
                <span className="sign-card__symbol" aria-hidden="true">{signSymbol[sign]}</span>
                <p className="sign-card__name">{signNameTr[sign]}</p>
                <span className={`element-badge ${elementClassName[element]}`}>{elementTr[element]}</span>
                <p className="sign-card__trait">{signDateRangeTr[sign]}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Astroloji araçları</h2>
        <div className="tool-grid">
          <Link href="/burc-hesaplama" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">🔎</span>
            <strong className="tool-card__title">Burç Hesaplama</strong>
            <span className="tool-card__text">Doğum tarihini gir, güneş burcunu ve özelliklerini anında öğren.</span>
          </Link>
          <Link href="/yukselen-burc-hesaplama" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">🌅</span>
            <strong className="tool-card__title">Yükselen Burç Hesaplama</strong>
            <span className="tool-card__text">Doğum tarihi, saati ve şehrinle yükselen burcunu hesapla.</span>
          </Link>
          <Link href="/compatibility" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">💞</span>
            <strong className="tool-card__title">Burç Uyumu</strong>
            <span className="tool-card__text">İki burcu seç, 100 üzerinden uyum puanını ve analizini gör.</span>
          </Link>
          <Link href="/zodiac" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">✦</span>
            <strong className="tool-card__title">Burç Rehberi</strong>
            <span className="tool-card__text">12 burcun karakter, aşk, kariyer ve para eğilimleri.</span>
          </Link>
        </div>
      </section>

      <ReportCta />

      <FaqBlock faqs={faqs} />

      <section className="seo-block">
        <h2>Burç Yorumları Nasıl Okunur?</h2>
        <p>
          Günlük burç yorumları, gökyüzündeki hareketlerin genel bir yorumudur ve herkes için aynı
          şekilde işlemez. En verimli okuma biçimi, yorumu bir tahmin listesi gibi değil, güne dair bir
          hatırlatma olarak ele almaktır. Aynı gün için hem güneş burcunu hem de yükselen burcunu okumak
          çoğu kişiye daha tanıdık gelir.
        </p>
        <p>
          Astrova&apos;daki tüm içerikler bilgilendirme ve eğlence amaçlıdır; tıbbi, hukuki veya finansal
          tavsiye yerine geçmez.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Günlük Burç Yorumları",
          inLanguage: "tr",
          hasPart: zodiacSigns.map((sign) => ({
            "@type": "Article",
            name: `${signNameTr[sign]} Burcu Günlük Yorum`,
            url: `/horoscope/daily/${sign}`,
          })),
        }}
      />
      <ToolLinks />

    </div>
  );
}
