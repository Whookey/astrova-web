import { ReportCta } from "@/components/public/report-cta";
import { ToolLinks } from "@/components/public/tool-links";
import type { Metadata } from "next";
import Link from "next/link";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { RisingSignCalculator } from "@/components/public/rising-sign-calculator";
import { signNameTr, signSymbol } from "@/lib/content/astro-basics";
import { zodiacSigns } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

export const metadata: Metadata = withPublicMetadata({
  pathname: "/yukselen-burc-hesaplama",
  title: "Yükselen Burç Hesaplama — Doğum Saatine Göre",
  description:
    "Doğum tarihi, saati ve şehrini gir, yükselen burcunu ücretsiz hesapla. Yükselen burç nedir, nasıl hesaplanır ve neyi anlatır?",
  ogType: "website",
});

const faqs = [
  {
    question: "Yükselen burç nedir?",
    answer:
      "Yükselen burç, doğduğun anda doğu ufkunda yükselmekte olan burçtur. Astrolojide dışarıya yansıttığın ilk izlenimi, tavrını ve hayata yaklaşım biçimini temsil eder. Doğum haritasının birinci evinin başlangıcıdır.",
  },
  {
    question: "Yükselen burç hesaplamak için neye ihtiyaç var?",
    answer:
      "Doğum tarihi, mümkün olduğunca kesin doğum saati ve doğum yeri gerekir. Yükselen burç yaklaşık her iki saatte bir değiştiği için, doğum saatindeki küçük hatalar sonucu değiştirebilir.",
  },
  {
    question: "Doğum saatimi bilmiyorsam ne yapmalıyım?",
    answer:
      "Doğum saati nüfus cüzdanı kayıtlarında, doğum belgesinde veya hastane kayıtlarında yer alır. Saatini hiç bilmiyorsan yükselen burç güvenilir biçimde hesaplanamaz; bu durumda güneş burcu yorumlarını takip etmek daha doğru olur.",
  },
  {
    question: "Yükselen burç mu güneş burcu mu daha önemli?",
    answer:
      "İkisi farklı şeyleri anlatır, biri diğerinden üstün değildir. Güneş burcu iç motivasyonu ve öz kimliği, yükselen burç ise insanların seni ilk tanıdığında gördüğü tavrı gösterir. Günlük yorumları her ikisi için de okumak yaygın bir yaklaşımdır.",
  },
  {
    question: "Hesaplama ne kadar doğru?",
    answer:
      "Hesaplama standart astronomik formüllerle yapılır ve Türkiye'nin geçmiş saat dilimi değişikliklerini (2016 öncesi yaz saati uygulaması dahil) hesaba katar. Yine de sonuç girdiğin doğum saatinin doğruluğu kadar kesindir; burç sınırına yakın sonuçlarda uyarı gösterilir.",
  },
];

export default function RisingSignCalculatorPage() {
  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Yükselen Burç Hesaplama", href: "/yukselen-burc-hesaplama" },
        ]}
      />

      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">Ücretsiz araç</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            Yükselen Burç Hesaplama
          </h1>
          <p className="pub-section__copy">
            Doğum tarihini, saatini ve şehrini gir; yükselen burcunu ve tam derecesini hesaplayalım.
            Hesaplama Türkiye&apos;nin geçmiş saat dilimi değişikliklerini de dikkate alır.
          </p>
        </div>

        <RisingSignCalculator />
      </section>

      <section className="pub-section">
        <h2 className="section-title">Yükselen burcuna göre rehberler</h2>
        <div className="chip-grid">
          {zodiacSigns.map((sign) => (
            <Link key={sign} className="chip-link" href={`/zodiac/${sign}`}>
              <span aria-hidden="true">{signSymbol[sign]}</span> Yükselen {signNameTr[sign]}
            </Link>
          ))}
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Diğer araçlar</h2>
        <div className="tool-grid">
          <Link href="/burc-hesaplama" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">🔎</span>
            <strong className="tool-card__title">Burç Hesaplama</strong>
            <span className="tool-card__text">Doğum tarihinden güneş burcunu öğren.</span>
          </Link>
          <Link href="/compatibility" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">💞</span>
            <strong className="tool-card__title">Burç Uyumu</strong>
            <span className="tool-card__text">İki burcun uyum puanını ve analizini gör.</span>
          </Link>
          <Link href="/horoscope" className="tool-card">
            <span className="tool-card__icon" aria-hidden="true">📅</span>
            <strong className="tool-card__title">Günlük Burç Yorumları</strong>
            <span className="tool-card__text">12 burcun bugünkü yorumu.</span>
          </Link>
        </div>
      </section>

      <ReportCta context="rising" />

      <FaqBlock faqs={faqs} />

      <section className="seo-block">
        <h2>Yükselen Burç Neyi Anlatır?</h2>
        <p>
          Yükselen burç, doğum haritasında birinci evin başladığı noktadır ve genellikle
          &quot;görünen yüz&quot; olarak tarif edilir. İnsanların seni ilk tanıdıklarında algıladığı
          tavır, dış görünüşe yaklaşımın ve yeni durumlara verdiğin ilk tepki bu burçla ilişkilendirilir.
        </p>
        <p>
          Yükselen burç yaklaşık iki saatte bir değişir; bu yüzden aynı gün doğan iki kişinin yükselen
          burcu farklı olabilir. Doğum saatinin dört dakikalık hatası, hesaplanan dereceyi yaklaşık bir
          derece kaydırır. Sonucun burç sınırına yakın çıkması durumunda saatini doğrulaman önerilir.
        </p>
        <p>
          Bu araçtaki hesaplamalar bilgilendirme ve eğlence amaçlıdır ve profesyonel astroloji
          danışmanlığının yerine geçmez.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Astrova Yükselen Burç Hesaplama",
          applicationCategory: "LifestyleApplication",
          operatingSystem: "Web",
          inLanguage: "tr",
          offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
        }}
      />
      <ToolLinks omit="/yukselen-burc-hesaplama" />

    </div>
  );
}
