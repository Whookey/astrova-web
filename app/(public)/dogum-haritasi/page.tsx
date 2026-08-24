import Link from "next/link";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { NatalChartForm } from "@/components/public/natal-chart-form";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  shopierPaymentApiEnabled,
} from "@/lib/config/env";
import { withPublicMetadata } from "@/lib/seo/public-seo";

export const metadata = withPublicMetadata({
  pathname: "/dogum-haritasi",
  title: "Doğum Haritası Hesaplama — Ücretsiz ve Detaylı",
  description:
    "Doğum tarihi, saati ve şehrini gir; gezegenlerinin burç ve ev yerleşimlerini, yükselen burcunu, açılarını ve element dengeni ücretsiz hesapla.",
});

const faqs = [
  {
    question: "Doğum haritası nedir?",
    answer:
      "Doğum haritası, doğduğun an gökyüzündeki gezegenlerin konumunu gösteren bir şemadır. Güneş burcun yılın hangi döneminde doğduğunu söyler; doğum haritası ise on gezegenin hangi burçta ve hangi yaşam alanında (ev) bulunduğunu gösterir. Bu yüzden aynı gün doğan iki kişinin haritası birbirinden farklı olabilir.",
  },
  {
    question: "Doğum saatimi bilmiyorum, yine de hesaplayabilir miyim?",
    answer:
      "Evet. Saat olmadan gezegenlerin hangi burçta olduğu hesaplanabilir ve bu haritanın büyük kısmıdır. Ancak yükselen burç, tepe noktası (MC) ve ev yerleşimleri tamamen doğum saatine bağlıdır; saat bilinmiyorsa bunlar hesaplanamaz. Ayrıca Ay hızlı hareket ettiği için bir gün içinde burç değiştirmiş olabilir.",
  },
  {
    question: "Doğum saatinin birkaç dakika şaşması sonucu değiştirir mi?",
    answer:
      "Yükselen burç için evet. Yükselen yaklaşık her 4 dakikada 1 derece ilerler ve her 2 saatte bir burç değiştirir. Doğum saatin burç sınırına yakınsa birkaç dakikalık fark yükselenini değiştirebilir. Gezegenlerin burçları ise Ay dışında saatten neredeyse etkilenmez.",
  },
  {
    question: "Hesaplamalar ne kadar doğru?",
    answer:
      "Gezegen konumları standart astronomik serilerle hesaplanır ve gerçek gökyüzü konumundan sapma bir derecenin çok altındadır. Doğruluğu sınırlayan şey hesaplama değil, doğum saatinin ne kadar kesin bilindiğidir.",
  },
  {
    question: "Hangi ev sistemi kullanılıyor?",
    answer:
      "Tam Burç (Whole Sign) ev sistemi. Yükselen burcunun tamamı 1. ev sayılır, sonraki burç 2. ev olacak şekilde devam eder. Geleneksel astrolojinin kullandığı sistemdir ve ev sınırları burç sınırlarıyla örtüştüğü için yorumlaması en nettir.",
  },
  {
    question: "Neden e-posta adresi isteniyor?",
    answer:
      "Haritan ekranda ücretsiz ve eksiksiz görünür; e-posta adresi hesaplamanın önünde bir engel değildir. Adresi, haritanın bir kopyasını sana gönderebilmek için istiyoruz — sayfayı kapattığında sonuç kaybolur, e-postadaki kopya kalır. Ayrıca istersen günlük burç yorumunu da aynı adrese gönderiyoruz; ayrılmak için e-postayı yanıtlaman yeterli.",
  },
  {
    question: "Doğum şehrim listede yoksa ne yapmalıyım?",
    answer:
      "Listede Türkiye'nin 81 ilinin tamamı var. Doğduğun ilçe listede görünmüyorsa bağlı olduğu ili seç: ilçe ile il merkezi arasındaki mesafe yükseleni tipik olarak bir derecenin altında değiştirir, yani sonucu etkilemez. Yurt dışında doğduysan hesaplama Türkiye saat dilimine göre çalıştığı için şu an doğru sonuç vermez.",
  },
];

export default function DogumHaritasiPage() {
  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Doğum Haritası", href: "/dogum-haritasi" },
        ]}
      />

      <header className="hero-card page-stack">
        <span className="eyebrow">Ücretsiz araç</span>
        <h1 className="page-title">Doğum Haritası Hesaplama</h1>
        <p className="page-copy">
          Doğum tarihini, saatini ve şehrini gir. On gezegenin hangi burçta ve hangi evde
          olduğunu, yükselen burcunu, tepe noktanı, aralarındaki açıları ve element dengeni
          saniyeler içinde gör. Kayıt gerekmez, ücret yok.
        </p>
      </header>

      <NatalChartForm
        paidReport={{
          enabled: natalReportEnabled,
          price: natalReportPrice,
          currency: natalReportCurrency,
          requiresBuyerDetails: shopierPaymentApiEnabled,
        }}
      />

      <FaqBlock faqs={faqs} />

      <section className="seo-block">
        <h2>Doğum Haritası Nasıl Okunur?</h2>
        <p>
          Bir doğum haritasını okumaya üç yerden başlanır. <strong>Güneş</strong> burcun temel
          kimliğini ve yaşam yönünü, <strong>Ay</strong> burcun duygusal ihtiyaçlarını ve
          kendini nasıl yatıştırdığını, <strong>yükselen</strong> burcun ise dış dünyaya nasıl
          göründüğünü anlatır. Astrolojide bu üçlüye &ldquo;büyük üçlü&rdquo; denir ve bir kişiyi
          yalnızca güneş burcundan çok daha iyi tarif eder.
        </p>
        <p>
          İkinci katman <strong>evlerdir</strong>. Bir gezegenin burcu <em>nasıl</em> davrandığını,
          evi ise <em>nerede</em> davrandığını gösterir. Örneğin Venüs&apos;ün burcu nasıl
          sevdiğini, evi ise sevginin hayatının hangi alanında öne çıktığını anlatır.
        </p>
        <p>
          Üçüncü katman <strong>açılardır</strong>: gezegenlerin birbirine göre açtığı geometrik
          mesafeler. Kavuşum ve üçgen genelde akıcı, kare ve karşıt genelde gerilimli çalışır —
          ama gerilim burada kötü demek değildir; çoğu insan en çok geliştiği alanı sert
          açılarında bulur.
        </p>
        <p>
          Son olarak <strong>element dengesi</strong> hızlı bir okuma sağlar. Ateş baskınsa
          harekete geçme, toprak baskınsa somutlaştırma, hava baskınsa düşünme ve iletişim, su
          baskınsa hissetme ve bağ kurma öne çıkar. Eksik element ise kendiliğinden gelmeyen,
          bilinçli olarak öğrenilen alanı gösterir.
        </p>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Diğer araçlar</h2>
        <div className="chip-grid">
          <Link className="chip-link" href="/yukselen-burc-hesaplama">
            Yükselen burç hesaplama
          </Link>
          <Link className="chip-link" href="/burc-hesaplama">
            Burç hesaplama
          </Link>
          <Link className="chip-link" href="/compatibility">
            Burç uyumu
          </Link>
          <Link className="chip-link" href="/horoscope">
            Günlük burç yorumları
          </Link>
        </div>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Astrova Doğum Haritası Hesaplama",
          applicationCategory: "LifestyleApplication",
          operatingSystem: "Web",
          inLanguage: "tr",
          offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
        }}
      />
    </div>
  );
}
