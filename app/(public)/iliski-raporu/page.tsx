import Link from "next/link";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { SynastryForm } from "@/components/public/synastry-form";
import {
  natalReportCurrency,
  publicSiteUrl,
  shopierPaymentApiEnabled,
  synastryReportEnabled,
  synastryReportPrice,
  synastryReportPriceAmount,
  teslimatSozu,
} from "@/lib/config/env";
import { ODEME_SAGLAYICI, URUN } from "@/lib/content/urun";
import { withPublicMetadata } from "@/lib/seo/public-seo";

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

export const metadata = withPublicMetadata({
  pathname: "/iliski-raporu",
  title: "Burç Uyumu Hesaplama — İki Doğum Haritasının Karşılaştırması",
  description:
    "İki kişinin doğum tarihi, saati ve şehrini gir; aranızdaki gezegen açılarını, ev bindirmelerini ve hesaplanan uyum puanını ücretsiz gör. Ne anlama geldiğini anlatan kişiye özel ilişki analizi PDF olarak e-postana gelir.",
  // Arac sayfasi; makale degil.
  ogType: "website",
});

const faqs = [
  {
    question: "Burç uyumu ile ilişki raporu arasındaki fark ne?",
    answer:
      "Burç uyumu iki güneş burcunu karşılaştırır — yani 144 olası kombinasyondan biri. İlişki raporu (sinastri) iki kişinin tam doğum haritasını karşılaştırır: on gezegenin birbirine yaptığı açılar, kimin gezegeninin kimin hangi yaşam alanına düştüğü, Ay ve Venüs yerleşimleri. Aynı burç çiftinden iki farklı ilişkinin raporu birbirinden tamamen farklı çıkar.",
  },
  {
    question: "Uyum puanı nasıl hesaplanıyor?",
    answer:
      "İki harita arasındaki gezegen açılarının ağırlıklı toplamından. Üçgen ve altmışlık kolaylaştırıcı, kare ve karşıtlık zorlayıcı sayılır; kavuşum ikisinin arasındadır. Kişisel gezegenler (Güneş, Ay, Venüs, Mars) ağır, kuşak gezegenleri (Uranüs, Neptün, Plüton) hafif sayılır — çünkü yaşıt iki kişide kuşak gezegenleri kaçınılmaz olarak açı yapar ve bu ilişki hakkında hiçbir şey söylemez. Açının sıkılığı da hesaba katılır: 0,2 derecelik bir açı ile 6 derecelik bir açı aynı ağırlıkta değildir.",
  },
  {
    question: "Düşük puan ilişkinin yürümeyeceği anlamına mı geliyor?",
    answer:
      "Hayır ve rapor da böyle bir cümle kurmaz. Puan, açıların dağılımını özetleyen bir ölçüdür; hangi konuların kolay, hangilerinin emek isteyeceğini gösterir. Zorlayıcı açısı çok olan ilişkiler çoğu zaman en çok şey öğretenlerdir. Astroloji eğilim anlatır, sonuç bildirmez — raporda 'bu ilişki yürümez' ya da 'bu kişiyle evleneceksin' türü cümleler yer almaz.",
  },
  {
    question: "Doğum saatlerini bilmiyoruz, yine de olur mu?",
    answer:
      "Olur. Saat olmadan da gezegenlerin burçları ve aralarındaki açılar hesaplanır; raporun en büyük kısmı budur. Hesaplanamayan tek şey ev bindirmeleri — birinin gezegeninin diğerinin hayatının hangi alanına düştüğü — çünkü ev sistemi tamamen doğum saatine bağlıdır. Saat bilinmiyorsa rapor ev yerleşimlerinden hiç söz etmez; uydurmaz.",
  },
  {
    question: "Neden iki isim isteniyor?",
    answer:
      "Rapor iki haritayı karşılaştırdığı için her cümlede kimin gezegeninden söz ettiğini yazmak zorunda: 'Venüs Boğa'da' iki haritada iki farklı şey demek. Yazılan her cümle teslimden önce hesaplanan haritalara karşı denetleniyor ve bu denetim sahipliği isimden okuyor. Aynı isim ya da biri diğerinin içinde geçen iki isim (Ali / Ali Can) denetimi imkânsız kılar, o yüzden farklı iki isim gerekiyor.",
  },
  {
    question: "Karşımdaki kişinin haberi olmadan rapor alabilir miyim?",
    answer:
      "Teknik olarak evet — ihtiyacın olan tek şey doğum tarihi, saati ve şehri. Ama rapor iki kişiyi de anlatan bir metin ve içinde ikisinin de zorlandığı yerler yazıyor; bunu paylaşmadan okumak, ilişkiye dair bir şeyi tek taraflı öğrenmek anlamına geliyor. Karar senin, ama rapor taraf tutmaz ve kimseyi haklı çıkarmaz.",
  },
  {
    question: "Rapor ne zaman elime geçiyor?",
    answer:
      `Ödemeniz doğrulandıktan sonra rapor iki haritanız için yazılır ve PDF olarak e-postana düşer; bu ${teslimatSozu} olur. Sayfayı kapatman bir şeyi bozmaz: teslimat e-postayla yapılıyor. Gelmediğini düşünüyorsan önce spam klasörüne bak, sonra sipariş numaran ve doğum tarihinle 'raporumu bul' sayfasından kendin ulaşabilirsin.`,
  },
  {
    question: "Ücretsiz olan ne, raporda ne var?",
    answer:
      "Ücretsiz kısımda hesaplamanın tamamını görürsün: uyum puanı, kolaylaştıran ve zorlayan açı sayısı, aranızdaki açıların listesi ve ev bindirmeleri. Kesilmiş ya da bulanıklaştırılmış bir bölüm yoktur. Rapor bunların ne anlama geldiğini yazar — duygusal ihtiyaçlar, çekim, iletişim, sürtünme ve uzun vade başlıkları altında.",
  },
];

export default function IliskiRaporuPage() {
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? `${natalReportCurrency} `;

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "İlişki Raporu", href: "/iliski-raporu" },
        ]}
      />

      <header className="hero-card page-stack">
        <span className="eyebrow">
          {synastryReportEnabled
            ? `Ücretsiz hesaplama · İlişki analizi ${symbol}${synastryReportPrice}`
            : "Ücretsiz araç"}
        </span>
        <h1 className="page-title">Burç Uyumu Hesaplama</h1>
        {/* İki paragraflık "burç uyumu ile sinastri arasındaki fark" anlatımı
            iki cümleye indi. Doğru olan uzun anlatım, sıradan bir ziyaretçiye
            girişte astroloji dersi veriyordu; 144 kombinasyon, ev bindirmesi
            ve açı ağırlıkları aşağıda, SSS'te ve anlatı bölümünde duruyor. */}
        <p className="page-copy">
          İkinizin doğum tarihini, saatini ve şehrini gir. Aranızdaki gezegen açılarını ve
          hesaplanan uyum puanını saniyeler içinde gör. Kayıt gerekmez, ücret yok.
        </p>
        <p className="page-copy">
          Burç uyumu genel bir karşılaştırmadır; burada <strong>ikinizin tam doğum
          haritası</strong> karşılaştırılıyor.
        </p>
        <div className="inline-actions">
          <a className="button" href="#uyum-formu">
            Uyumumuzu Ücretsiz Hesapla
          </a>
        </div>
      </header>

      <div id="uyum-formu">
        <SynastryForm
          paidReport={{
            enabled: synastryReportEnabled,
            price: synastryReportPrice,
            currency: natalReportCurrency,
            requiresBuyerDetails: shopierPaymentApiEnabled,
            teslimatSozu,
          }}
        />
      </div>

      <section id="iliski-raporu-detay" className="pub-section">
        <h2 className="section-title">Ücretsiz olan ne, analizde ne var?</h2>
        <p className="pub-section__copy">
          Hesaplamanın tamamı ücretsiz — kesilmiş bölüm, bulanık kutu, &ldquo;bu özellik
          ücretli sürümde&rdquo; yazısı yok. Ücretli olan hesaplama değil, yorum.
        </p>

        <div className="split-cards">
          <div className="card split-cards__item">
            <span className="eyebrow">Ücretsiz</span>
            <h3 className="split-cards__title">Hesaplamanın kendisi</h3>
            <ul className="offer-card__list">
              <li>Hesaplanan uyum puanı ve nasıl çıktığı</li>
              <li>Kolaylaştıran ve zorlayan açı sayısı</li>
              <li>Aranızdaki gezegen açılarının listesi</li>
              <li>Ev bindirmeleri (iki doğum saati de biliniyorsa)</li>
              <li>İkinizin de Güneş, Ay ve yükselen burcu</li>
            </ul>
          </div>

          <div className="card split-cards__item split-cards__item--paid">
            <span className="eyebrow">
              {URUN.sinastri.ad} · {symbol}
              {synastryReportPrice}
            </span>
            <h3 className="split-cards__title">Bunların size ne anlattığı</h3>
            <ul className="offer-card__list">
              <li>Her açının bu ilişkide günlük hayatta nasıl göründüğü</li>
              <li>Duygusal ihtiyaçlar: kim neyle güvende hisseder, nerede ıskalıyorsunuz</li>
              <li>Çekim: Venüs ve Mars üzerinden, neyle beslenir neyle söner</li>
              <li>İletişim ve tartışmanın nasıl büyüdüğü</li>
              <li>Sürtünme — yumuşatılmadan, her biri ne yapılabileceğiyle birlikte</li>
              <li>Uzun vade: bu bağı ne kalıcı kılar, ne yorar</li>
              <li>PDF olarak e-postana, tek seferlik ödeme</li>
            </ul>
            <p className="tiny-copy">
              <Link href="/ornek-rapor">Ödemeden önce tam örneği oku →</Link>
            </p>
          </div>
        </div>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Ödemeden sonra ne oluyor?</h2>
        <ol className="numbered-steps">
          <li>
            <strong>Uyumu hesaplarsın.</strong> İki kişinin doğum bilgilerini girersin, açılar
            ve puan ekranda çıkar. Rapor bu hesaptan yazılacağı için önce bu adım gerekir.
          </li>
          <li>
            <strong>Ödemeyi {ODEME_SAGLAYICI} üzerinden yaparsın.</strong> Ödeme sayfası
            yeni bir sekmede açılır ve {ODEME_SAGLAYICI} tarafından barındırılır; kart
            bilgilerin bize hiç uğramaz.
          </li>
          <li>
            <strong>Rapor yazılır ve e-postana düşer.</strong> Teslimat e-postayla yapılıyor,
            yani sekmeyi kapatman bir şeyi bozmaz. PDF {teslimatSozu} gelir.
          </li>
        </ol>
        <p className="tiny-copy">
          Raporun gelmediğini düşünüyorsan spam klasörüne bak, sonra sipariş numaranla{" "}
          <Link href="/raporumu-bul">raporumu bul</Link> sayfasını dene ya da bize yaz:{" "}
          <Link href="/contact">iletişim sayfası</Link>.
        </p>
      </section>

      <FaqBlock faqs={faqs} />

      <section className="seo-block">
        <h2>Sinastri Nedir, Nasıl Okunur?</h2>
        <p>
          <strong>Sinastri</strong>, iki doğum haritasının üst üste bindirilerek
          karşılaştırılmasıdır. Tek bir haritada gezegenlerin birbirine yaptığı açılara
          bakılırken, sinastride bir kişinin gezegenleriyle diğerinin gezegenleri arasındaki
          açılara bakılır. &ldquo;Senin Venüs&apos;ün, onun Mars&apos;ı&rdquo; gibi.
        </p>
        <p>
          En çok okunan temaslar <strong>Güneş–Ay</strong> (kimlik ile duygusal ihtiyacın
          birbirini tanıması), <strong>Venüs–Mars</strong> (çekim ve arzu),{" "}
          <strong>Ay–Ay</strong> (iki kişinin güvende hissetme biçiminin uyuşup uyuşmadığı) ve{" "}
          <strong>Satürn temasları</strong>dır. Satürn ağır bir gezegendir: bir ilişkiye hem
          kalıcılık hem de ağırlık katar, ve sinastride en çok yanlış anlaşılan yerleşimdir.
        </p>
        <p>
          İkinci katman <strong>ev bindirmeleridir</strong>. Bir kişinin gezegeni diğerinin
          hangi evine düşüyorsa, o kişinin hayatının o alanında hissedilir. Örneğin birinin
          Venüs&apos;ü diğerinin 4. evine düşüyorsa ilişki ev ve aile alanında yoğunlaşır; 10.
          evine düşüyorsa kariyer ve dışarıdan görünürlük alanında. Bu katman yalnızca iki
          doğum saati de biliniyorsa hesaplanabilir.
        </p>
        <p>
          Üçüncü olarak <strong>element ve nitelik dengesi</strong> karşılaştırılır. İki ateş
          haritası hızlı ve yüksek tempolu ama yorucu bir ritim kurar; ateş ile toprak
          arasındaki fark hız üzerine tekrar eden bir tartışma çıkarır. Bunlar kusur değil,
          farkında olununca yönetilebilir farklardır — raporun asıl işi de bunu göstermektir.
        </p>
      </section>

      <section className="pub-section">
        <h2 className="section-title">Diğer araçlar</h2>
        <div className="chip-grid">
          <Link className="chip-link" href="/dogum-haritasi">
            Doğum haritası hesaplama
          </Link>
          <Link className="chip-link" href="/yukselen-burc-hesaplama">
            Yükselen burç hesaplama
          </Link>
          <Link className="chip-link" href="/compatibility">
            Burç uyumu tabloları
          </Link>
          <Link className="chip-link" href="/burc-hesaplama">
            Burç hesaplama
          </Link>
        </div>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebApplication",
              name: "Astrova Burç Uyumu ve Sinastri Hesaplama",
              applicationCategory: "LifestyleApplication",
              operatingSystem: "Web",
              inLanguage: "tr",
              offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
            },
            {
              "@type": "Product",
              name: `Astrova — ${URUN.sinastri.ad} (PDF)`,
              description:
                "İki doğum haritasını karşılaştıran, aralarındaki açıları ve ev bindirmelerini duygusal ihtiyaçlar, çekim, iletişim, sürtünme ve uzun vade başlıkları altında yorumlayan, kişiye özel yazılan ve PDF olarak e-postayla teslim edilen rapor.",
              brand: { "@type": "Brand", name: "Astrova" },
              category: "Dijital ürün",
              offers: {
                "@type": "Offer",
                price: String(synastryReportPriceAmount ?? synastryReportPrice),
                priceCurrency: natalReportCurrency,
                availability: synastryReportEnabled
                  ? "https://schema.org/InStock"
                  : "https://schema.org/PreOrder",
                url: `${publicSiteUrl}/iliski-raporu#iliski-raporu-detay`,
              },
            },
          ],
        }}
      />
    </div>
  );
}
