import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { ToolLinks } from "@/components/public/tool-links";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { getAllZodiacProfiles } from "@/lib/content/public-content";
import { type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

export const metadata: Metadata = withPublicMetadata({
  pathname: "/zodiac",
  title: "Burç Rehberi — 12 Burç",
  description: "12 burcun karakter, aşk, kariyer ve para eğilimlerini tek rehberde incele.",
  ogType: "website",
});

const signSymbols: Record<ZodiacSign, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋",
  leo: "♌", virgo: "♍", libra: "♎", scorpio: "♏",
  sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
};

const elementClass: Record<string, string> = {
  Ateş: "element-badge--fire", Toprak: "element-badge--earth",
  Hava: "element-badge--air", Su: "element-badge--water",
};

export default function ZodiacIndexPage() {
  const signs = getAllZodiacProfiles();

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burçlar", href: "/zodiac" },
        ]}
      />
      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">12 Burç</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            Burç Rehberi
          </h1>
          <p className="pub-section__copy">
            Her burç için kişilik analizi, aşk ve kariyer odağı, uyum rehberi ve günlük yorum sayfalarına buradan ulaşabilirsin.
          </p>
        </div>
        <div className="sign-grid">
          {signs.map((item) => {
            const elementKey = item.element.tr;
            const elemClass = elementClass[elementKey] ?? "element-badge--air";
            return (
              <Link key={item.sign} href={`/zodiac/${item.sign}`} className="sign-card">
                <span className="sign-card__symbol" aria-hidden="true">{signSymbols[item.sign]}</span>
                <p className="sign-card__name">{item.names.tr}</p>
                <span className={`element-badge ${elemClass}`}>{elementKey}</span>
                <p className="sign-card__trait">{item.traitSummary.tr}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="seo-block">
        <h2>Burçlar Hakkında</h2>
        <p>
          Astrolojide 12 güneş burcu, doğum tarihine göre belirlenir ve kişilik eğilimlerini, ilişki dinamiklerini ve
          günlük enerjiyi yorumlamak için kullanılır. Her burç bir elemente (ateş, toprak, hava, su) ve bir modaliteye
          (öncü, sabit, değişken) aittir.
        </p>
        <p>
          Bu rehberlerdeki içerikler bilgilendirme amaçlıdır. Astroloji bir farkındalık çerçevesi sunar; kesin tahminler içermez.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Burç Rehberi",
          hasPart: signs.map((item) => ({
            "@type": "Article",
            name: item.names.tr,
            url: `/zodiac/${item.sign}`,
          })),
        }}
      />
      <ToolLinks />

    </div>
  );
}
