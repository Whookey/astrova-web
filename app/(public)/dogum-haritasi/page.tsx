import Link from "next/link";
import { FaqBlock } from "@/components/public/faq-block";
import { JsonLd } from "@/components/public/json-ld";
import { NatalChartForm } from "@/components/public/natal-chart-form";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  natalReportPriceAmount,
  publicSiteUrl,
  shopierPaymentApiEnabled,
  teslimatSozu,
} from "@/lib/config/env";
import { INSTAGRAM_HESABI, MESAJ_KELIMESI } from "@/lib/content/iletisim";
import { ODEME_SAGLAYICI, URUN } from "@/lib/content/urun";
import { withPublicMetadata } from "@/lib/seo/public-seo";

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

export const metadata = withPublicMetadata({
  pathname: "/dogum-haritasi",
  title: "Doğum Haritası Hesaplama — Ücretsiz Harita, Detaylı Yorum",
  description:
    "Doğum tarihi, saati ve şehrini gir; gezegenlerinin burç ve ev yerleşimlerini, yükselen burcunu, açılarını ve element dengeni ücretsiz hesapla. Haritanın sana ne anlattığını yazan kişiye özel analiz PDF olarak e-postana gelir.",
  // Arac sayfasi; makale degil.
  ogType: "website",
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
    question: "E-posta adresi vermem gerekiyor mu?",
    answer:
      "Hayır. Formda yalnızca doğum tarihi, saati ve şehri isteniyor; harita ekranda ücretsiz ve eksiksiz çıkıyor. Üyelik ya da e-posta istenmiyor.",
  },
  {
    question: "Kart kullanmadan yorum alabilir miyim?",
    answer:
      `Evet. Instagram'dan @${INSTAGRAM_HESABI} hesabına "${MESAJ_KELIMESI}" yazman yeterli. Doğum günün, saatin ve şehrin sorulur; hazırlanan yorumun bağlantısı mesajla sana gelir. Ödemeyi mesajda birlikte konuşuruz, kart bilgisi girmen gerekmez.`,
  },
  {
    question: "Kişisel analiz için ödeme nasıl yapılıyor?",
    answer:
      `Ödeme ${ODEME_SAGLAYICI} üzerinden alınır; kart bilgilerin bize hiç uğramaz, ödeme sayfası ${ODEME_SAGLAYICI} tarafından barındırılır ve yeni bir sekmede açılır. Tek seferlik ödemedir, abonelik değildir — sonradan yenilenen bir ücret çıkmaz.`,
  },
  {
    question: "Rapor ne zaman elime geçiyor?",
    answer:
      `Ödemen doğrulandıktan sonra rapor senin haritan için yazılır ve PDF olarak e-postana düşer; bu ${teslimatSozu} olur. Sayfayı kapatman bir şeyi bozmaz: teslimat e-postayla yapılıyor, tarayıcının açık kalmasına bağlı değil. Gelmediğini düşünüyorsan önce spam klasörüne bak, sonra 'raporumu bul' sayfasını aç — siparişin tarayıcından tanınır, tek yapman gereken doğum tarihini yazmak.`,
  },
  {
    question: "Rapor gerçekten kişiye özel mi, şablon mu?",
    answer:
      "Şablon değil. Rapor senin haritandaki gerçek yerleşimlerden yazılır: hangi gezegen hangi burçta ve evde, hangi açılar sıkı, element dengen nerede eksik. Aynı gün doğan iki kişinin doğum saati ve şehri farklıysa raporları da farklı çıkar.",
  },
  {
    question: "Raporum hangi e-posta adresine gelir?",
    answer:
      `${ODEME_SAGLAYICI} ödeme sayfasında yazdığın adrese. Not alman ya da ezberlemen gereken bir sipariş numarası yok: numara üretiliyor ama tarayıcında saklanıyor, siteye döndüğünde siparişin kendiliğinden bulunuyor. Rapor gelmezse önce spam klasörüne bak, sonra 'raporumu bul' sayfasını aç.`,
  },
  {
    question: "Ücretsiz harita ile kişisel analiz arasındaki fark ne?",
    answer:
      "Ücretsiz kısımda haritanın tamamını görürsün: on gezegenin burcu ve evi, yükselenin, tepe noktan, açıların ve element dengen. Kesilmiş ya da bulanıklaştırılmış bir bölüm yoktur. Analiz bunların sende ne anlama geldiğini yazar — hesaplama değil, yorum satılıyor.",
  },
  {
    question: "Doğum şehrim listede yoksa ne yapmalıyım?",
    answer:
      "Listede Türkiye'nin 81 ilinin tamamı var. Doğduğun ilçe listede görünmüyorsa bağlı olduğu ili seç: ilçe ile il merkezi arasındaki mesafe yükseleni tipik olarak bir derecenin altında değiştirir, yani sonucu etkilemez. Yurt dışında doğduysan hesaplama Türkiye saat dilimine göre çalıştığı için şu an doğru sonuç vermez.",
  },
];

export default function DogumHaritasiPage() {
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? `${natalReportCurrency} `;

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Doğum Haritası", href: "/dogum-haritasi" },
        ]}
      />

      <header className="hero-card page-stack">
        {/* Satın alma yolu kapalıyken fiyatı en tepede duyurmak, alınamayan
            bir şeyi satıyor gibi görünmek olurdu. Ürünün tarifi ve fiyatı
            aşağıdaki bölümde yine duruyor. */}
        <span className="eyebrow">
          {natalReportEnabled
            ? `Ücretsiz harita · Kişisel analiz ${symbol}${natalReportPrice}`
            : "Ücretsiz araç"}
        </span>
        <h1 className="page-title">Doğum Haritası Hesaplama</h1>
        {/* Tek paragraf, tek düğme.
            İki paragraf ve iki eşit düğme vardı; ikincisi ("Detaylı raporda ne
            var?") ziyaretçiyi henüz haritasını görmeden fiyat bölümüne
            yolluyordu. Ürünün tarifi aşağıda duruyor ve haritayı hesaplayan
            kişi zaten oraya iniyor — bu sayfanın istediği tek şey hesaplama. */}
        <p className="page-copy">
          Doğum tarihini, saatini ve şehrini gir. On gezegenin hangi burçta ve hangi evde
          olduğunu, yükselen burcunu, açılarını ve element dengeni saniyeler içinde gör.
          Kayıt gerekmez, ücret yok.
        </p>
        <div className="inline-actions">
          <a className="button" href="#harita-formu">
            Haritamı Ücretsiz Hesapla
          </a>
        </div>
      </header>

      <div id="harita-formu">
        <NatalChartForm
          paidReport={{
            enabled: natalReportEnabled,
            price: natalReportPrice,
            currency: natalReportCurrency,
            requiresBuyerDetails: shopierPaymentApiEnabled,
            teslimatSozu,
          }}
        />
      </div>

      {/* ── Ücretsiz / raporda ───────────────────────────────────────────────
          Ürünün tarifi, satın alma yolu açık olmasa da duruyor: bir ödeme
          sağlayıcısı hesabı incelerken gerçek bir ürün sayfası bulabilmeli ve
          fiyatı, kapsamı, teslimatı orada yazmalı. */}
      <section id="detayli-rapor" className="pub-section">
        <h2 className="section-title">Ücretsiz olan ne, analizde ne var?</h2>
        <p className="pub-section__copy">
          Haritanın tamamı ücretsiz — kesilmiş bölüm, bulanık kutu, &ldquo;bu özellik
          ücretli sürümde&rdquo; yazısı yok. Ücretli olan hesaplama değil, yorum.
        </p>

        <div className="split-cards">
          <div className="card split-cards__item">
            <span className="eyebrow">Ücretsiz</span>
            <h3 className="split-cards__title">Haritanın kendisi</h3>
            <ul className="offer-card__list">
              <li>On gezegenin burcu ve evi</li>
              <li>Yükselen burç ve tepe noktası (MC)</li>
              <li>Gezegenler arası açılar</li>
              <li>Element ve nitelik dengesi</li>
            </ul>
          </div>

          <div className="card split-cards__item split-cards__item--paid">
            <span className="eyebrow">
              {URUN.natal.ad} · {symbol}
              {natalReportPrice}
            </span>
            <h3 className="split-cards__title">Haritanın sana ne anlattığı</h3>
            <ul className="offer-card__list">
              <li>On gezegenin her biri için burç, ev ve açı yorumu — özet değil, tek tek</li>
              <li>Yükselen ve tepe noktası üzerinden kariyer ve görünürlük okuması</li>
              <li>En sıkı beş açının ne anlama geldiği ve nasıl çalıştığı</li>
              <li>Element ve nitelik dengenin günlük hayatta nereye denk düştüğü</li>
              <li>Satürn ve Jüpiter yerleşimlerine göre önümüzdeki dönem</li>
              <li>PDF olarak e-postana, tek seferlik ödeme</li>
            </ul>
            <p className="tiny-copy">
              <Link href="/ornek-rapor">Ödemeden önce tam örneği oku →</Link>
            </p>
          </div>
        </div>
      </section>

      {/* ── Ödemeden sonra ─────────────────────────────────────────────────
          Dijital bir ürünü tanımadığı bir siteden alan kişinin sorduğu ilk şey
          "param gitti, ne zaman ne gelecek" oluyor. Cevabı satın alma
          düğmesinin yanında olmadıkça satış orada kesiliyor. */}
      <section className="pub-section">
        <h2 className="section-title">Ödemeden sonra ne oluyor?</h2>
        <ol className="numbered-steps">
          <li>
            <strong>Haritanı hesaplarsın.</strong> Doğum bilgilerini girersin, harita ekranda
            çıkar. Rapor bu haritadan yazılacağı için önce bu adım gerekir.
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
          Raporun gelmediğini düşünüyorsan spam klasörüne bak, sonra sipariş referansınla
          birlikte bize yaz: <a href="/contact">iletişim sayfası</a>. Elle göndeririz.
        </p>
      </section>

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

      {/* İki ayrı şey satılıyor gibi görünmesin diye tek grafikte: hesaplama
          ücretsiz bir araç, rapor ise ücretli bir ürün. Fiyatı burada da
          bildirmek arama sonucunda ürünün fiyatla görünmesini sağlıyor. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebApplication",
              name: "Astrova Doğum Haritası Hesaplama",
              applicationCategory: "LifestyleApplication",
              operatingSystem: "Web",
              inLanguage: "tr",
              offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
            },
            {
              "@type": "Product",
              name: `Astrova — ${URUN.natal.ad} (PDF)`,
              description:
                "Doğum haritasındaki on gezegeni burcu, evi ve açılarıyla tek tek yorumlayan, kişiye özel yazılan ve PDF olarak e-postayla teslim edilen rapor.",
              brand: { "@type": "Brand", name: "Astrova" },
              category: "Dijital ürün",
              offers: {
                "@type": "Offer",
                price: String(natalReportPriceAmount ?? natalReportPrice),
                priceCurrency: natalReportCurrency,
                availability: natalReportEnabled
                  ? "https://schema.org/InStock"
                  : "https://schema.org/PreOrder",
                url: `${publicSiteUrl}/dogum-haritasi#detayli-rapor`,
              },
            },
          ],
        }}
      />
    </div>
  );
}
