import Link from "next/link";
import { NewsletterSignup } from "./newsletter-signup";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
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

// The signed-out homepage. This is the site's single most important indexable
// page, so it carries real content and links out to every public hub rather
// than being a bare sign-up prompt.
const faqs = [
  {
    question: "Astrova nedir?",
    answer:
      "Astrova, günlük burç yorumları, burç uyumu analizleri ve astroloji rehberleri sunan Türkçe bir platformdur. Ücretsiz hesap açarak kendi burcuna özel günlük analiz alabilir, burç odalarında aynı burçtan insanlarla sohbet edebilirsin.",
  },
  {
    question: "Günlük burç yorumlarını okumak için üye olmam gerekiyor mu?",
    answer:
      "Hayır. 12 burcun günlük yorumu, burç uyumu sayfaları ve hesaplama araçları üyelik olmadan herkese açıktır. Üyelik, kendi burcuna özel detaylı analiz ve topluluk özellikleri için gerekir.",
  },
  {
    question: "Burcumu bilmiyorum, nasıl öğrenirim?",
    answer:
      "Burç hesaplama aracına doğum tarihini girmen yeterli. Doğum saatini ve yerini de biliyorsan yükselen burç hesaplama aracıyla yükselen burcunu da öğrenebilirsin.",
  },
  {
    question: "Yorumlar ne sıklıkla güncelleniyor?",
    answer:
      "Günlük yorumlar her gün Türkiye saatiyle yenilenir. Haftalık, aylık ve yıllık rehberler ise ilgili dönem boyunca geçerlidir.",
  },
];

export function HomeLanding({ dateKey }: Readonly<{ dateKey: string }>) {
  return (
    <div className="page-stack">
      <section className="hero-card landing-hero page-stack">
        <span className="eyebrow">{formatDateKeyTr(dateKey)}</span>
        <h1 className="page-title landing-hero__title">
          Bugün yıldızlar senin için ne diyor?
        </h1>
        <p className="page-copy landing-hero__copy">
          Güneş burcun hikâyenin sadece başlangıcı. Doğum tarihini, saatini ve şehrini gir;
          on gezegenin, yükselenin ve ev yerleşimlerinin bulunduğu haritanı ücretsiz çıkar.
        </p>
        <div className="hero-actions">
          <Link className="button" href="/dogum-haritasi">
            Doğum haritamı çıkar
          </Link>
          <Link className="button--ghost" href="/horoscope">
            Günlük yorumlar
          </Link>
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Burcunun bugünkü yorumu</h2>
        <div className="sign-grid">
          {zodiacSigns.map((sign) => {
            const element = signElement[sign];
            return (
              <Link key={sign} href={`/horoscope/daily/${sign}`} className="sign-card">
                <span className="sign-card__symbol" aria-hidden="true">{signSymbol[sign]}</span>
                <p className="sign-card__name">{signNameTr[sign]}</p>
                <span className={`element-badge ${elementClassName[element]}`}>
                  {elementTr[element]}
                </span>
                <p className="sign-card__trait">{signDateRangeTr[sign]}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Ücretsiz araçlar</h2>
        <div className="tool-grid">
          <Link href="/dogum-haritasi" className="tool-card tool-card--feature">
            <span className="tool-card__icon" aria-hidden="true">🪐</span>
            <strong className="tool-card__title">Doğum Haritası</strong>
            <span className="tool-card__text">
              On gezegenin burç ve ev yerleşimleri, yükselenin, açıların ve element dengen.
            </span>
          </Link>
          <Link href="/burc-hesaplama" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">🔎</span>
            <strong className="tool-card__title">Burç Hesaplama</strong>
            <span className="tool-card__text">
              Doğum tarihini gir, güneş burcunu ve özelliklerini anında öğren.
            </span>
          </Link>
          <Link href="/yukselen-burc-hesaplama" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">🌅</span>
            <strong className="tool-card__title">Yükselen Burç Hesaplama</strong>
            <span className="tool-card__text">
              Doğum tarihi, saati ve şehrinle yükselen burcunu hesapla.
            </span>
          </Link>
          <Link href="/compatibility" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">💞</span>
            <strong className="tool-card__title">Burç Uyumu</strong>
            <span className="tool-card__text">
              İki burcu seç, 100 üzerinden uyum puanını ve detaylı analizi gör.
            </span>
          </Link>
          <Link href="/zodiac" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">✦</span>
            <strong className="tool-card__title">Burç Rehberi</strong>
            <span className="tool-card__text">
              12 burcun karakter, aşk, kariyer ve para eğilimleri.
            </span>
          </Link>
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Astrova&apos;da neler var?</h2>
        <div className="feature-grid">
          <article className="feature-card">
            <h3 className="feature-card__title">Her sabah sana özel analiz</h3>
            <p className="feature-card__text">
              Hesabını açtığında burcuna özel günlük analiz seni bekliyor: aşk, kariyer, para ve
              enerji başlıklarında günün ana teması.
            </p>
          </article>
          <article className="feature-card">
            <h3 className="feature-card__title">Burç odaları</h3>
            <p className="feature-card__text">
              Her burcun kendi odası var. Kendi burcundan insanlarla tanış, uyumlu burçların odalarına
              göz at, günlük sohbete katıl.
            </p>
          </article>
          <article className="feature-card">
            <h3 className="feature-card__title">Topluluk akışı</h3>
            <p className="feature-card__text">
              Paylaşım yap, yorum bırak, mesajlaş. Astroloji üzerinden kurulan sakin ve düzenli bir
              topluluk.
            </p>
          </article>
          <article className="feature-card">
            <h3 className="feature-card__title">Günlük seri</h3>
            <p className="feature-card__text">
              Her gün uğradığında serin büyür, yıldız seviyeni yükseltirsin. Küçük bir alışkanlık,
              düzenli bir takip.
            </p>
          </article>
        </div>
      </section>

      <section className="cta-card">
        <div className="cta-card__copy">
          <h2 className="cta-card__title">Ücretsiz katıl, burcunu takibe al</h2>
          <p className="cta-card__text">
            Kayıt bir dakika sürer. Günlük analizin, burç odan ve topluluk seni bekliyor.
          </p>
        </div>
        <div className="cta-card__actions">
          <Link className="button" href="/kayit-ol">
            Ücretsiz katıl
          </Link>
          <Link className="button--ghost" href="/giris">
            Giriş yap
          </Link>
        </div>
      </section>

      <FaqBlock faqs={faqs} />

      <section className="seo-block">
        <h2>Günlük Burç Yorumları ve Astroloji Rehberleri</h2>
        <p>
          Astrova&apos;da 12 burcun günlük yorumunu, haftalık ve aylık rehberlerini, 144 burç
          eşleşmesinin uyum analizini ve ücretsiz burç hesaplama araçlarını bulabilirsin. Tüm public
          içerikler üyelik gerektirmeden okunabilir.
        </p>
        <p>
          İçerikler bilgilendirme ve eğlence amaçlıdır. Astroloji kesin tahmin sunan bir yöntem değil,
          günü ve ilişkileri farklı bir açıdan düşünmeye yarayan bir çerçevedir; tıbbi, hukuki veya
          finansal tavsiye yerine geçmez.
        </p>
      </section>

      <NewsletterSignup source="home" />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Astrova",
          inLanguage: "tr",
          description:
            "Günlük burç yorumları, burç uyumu analizleri ve ücretsiz astroloji araçları.",
        }}
      />
    </div>
  );
}
