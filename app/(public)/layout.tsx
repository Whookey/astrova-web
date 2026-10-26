import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/public/json-ld";
import { PublicMobileMenu } from "@/components/public/public-mobile-menu";
import { natalReportEnabled, publicSiteUrl, supportEmail } from "@/lib/config/env";
import { INSTAGRAM_HESABI, INSTAGRAM_MESAJ_ADRESI } from "@/lib/content/iletisim";
import { withPublicMetadata } from "@/lib/seo/public-seo";

export async function generateMetadata(): Promise<Metadata> {
  return withPublicMetadata({
    pathname: "/",
    title: "Astrova Astroloji Rehberleri",
    description:
      "Doğum haritası hesaplama, günlük burç yorumları, burç uyumu ve astroloji rehberleri.",
    ogType: "website",
  });
}

// Menü, ziyaretçinin niyetiyle aynı sayıda madde taşıyor: üç.
//
//   1. Kendimi tanıyayım   → Doğum Haritası
//   2. İlişkimi anlayayım  → İlişki Uyumu
//   3. Her gün bakayım     → Günlük Burç
//
// Beş maddeydi ve ikisi (Yükselen Burç, Burçlar) yukarıdaki üç niyetin
// altındaki araçlardı — üst seviyeye çıktıklarında hepsi eşit ağırlıkta
// görünüyor ve seçim beş yönlü bir karara dönüşüyordu. Astroloji bilmeyen
// biri için "Yükselen Burç" ile "Doğum Haritası" arasındaki fark menüden
// okunamaz; ikisi de aynı düğmedir.
//
// Kalanlar kaybolmadı: keşif katmanı olarak telefon menüsünde ayrı bir
// başlığın altında, alt bilgide, her içerik sayfasındaki araç bloğunda ve
// ana sayfanın "Keşfet" satırında duruyor.
const navItems = [
  { href: "/dogum-haritasi", label: "Doğum Haritası" },
  { href: "/iliski-raporu", label: "İlişki Uyumu" },
  { href: "/horoscope", label: "Günlük Burç" },
];

// İkinci katman. Aynı menüde ama görsel olarak daha hafif ve "Keşfet"
// başlığının altında: bunlar bir sonraki adım değil, gezinilecek yerler.
const kesfetItems = [
  { href: "/yukselen-burc-hesaplama", label: "Yükselen Burç Hesaplama" },
  { href: "/burc-hesaplama", label: "Burç Hesaplama" },
  { href: "/zodiac", label: "Burç Rehberi" },
  { href: "/ornek-rapor", label: "Örnek Rapor" },
];

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-shell">
      <header className="public-header">
        <div className="public-container public-header__inner">
          <Link href="/" className="brand" aria-label="Ana Sayfa">
            <span className="brand__mark brand__mark--image">
              <Image src="/astrova-logo.png" alt="Astrova logo" width={42} height={42} priority style={{ width: "100%", height: "100%" }} />
            </span>
            <span className="brand__copy">
              <span className="brand__eyebrow">Astroloji</span>
              <span className="brand__title">Astrova</span>
            </span>
          </Link>

          <nav className="public-nav" aria-label="Genel gezinme">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>{item.label}</Link>
            ))}
          </nav>

          <div className="inline-actions inline-actions--tight">
            {/* Telefonda gizleniyor (bkz. .public-header__cta).
                Basligin icerigi tek satira sigmiyordu: marka, bu dugme ve
                hamburger yan yana ~500px istiyor, 360px'lik bir ekranda
                flex-wrap uculu bir yigin uretiyordu ve baslik 181px'e
                cikiyordu -- ana sayfada dogum haritasi formunun ilk ekrandan
                tamamen dusmesi demek. Ayni cagri telefonda kaybolmuyor:
                hamburger menunun en ustunde ayni adres ve ayni metinle
                duruyor (appHref/appLabel). */}
            <Link className="button--ghost public-header__cta" href="/dogum-haritasi">
              Haritamı Ücretsiz Çıkar
            </Link>
            <PublicMobileMenu
              navItems={navItems}
              kesfetItems={kesfetItems}
              appHref="/dogum-haritasi"
              appLabel="Haritamı Ücretsiz Çıkar"
            />
          </div>
        </div>
      </header>

      <main className="public-main">
        <div className="public-container page-stack">{children}</div>
      </main>

      <footer className="public-footer">
        <div className="public-container public-footer__grid">
          <div className="public-footer__brand">
            <Link href="/" className="brand">
              <span className="brand__mark brand__mark--image">
                <Image src="/astrova-logo.png" alt="Astrova" width={32} height={32} style={{ width: "100%", height: "100%" }} />
              </span>
              <span className="brand__title">Astrova</span>
            </Link>
            <p className="tiny-copy" style={{ maxWidth: "34ch", lineHeight: "1.65" }}>
              Doğum haritası hesaplama, burç yorumları ve astroloji rehberleri. İçerikler
              bilgilendirme amaçlıdır.
            </p>
            {/* Soru ve sipariş için tek kapı: Instagram mesajı. */}
            <p className="tiny-copy">
              <a href={INSTAGRAM_MESAJ_ADRESI} target="_blank" rel="noopener noreferrer">
                Instagram&apos;dan yaz: @{INSTAGRAM_HESABI}
              </a>
            </p>
          </div>

          <div>
            <p className="public-footer__col-title">Keşfet</p>
            <div className="public-footer__links">
              <Link href="/horoscope">Günlük Burç Yorumları</Link>
              <Link href="/zodiac">Burç Rehberi</Link>
              <Link href="/compatibility">Burç Uyumu</Link>
              <Link href="/glossary">Astroloji Sözlüğü</Link>
            </div>
          </div>

          <div>
            <p className="public-footer__col-title">Araçlar</p>
            <div className="public-footer__links">
              <Link href="/dogum-haritasi">Doğum Haritası Hesaplama</Link>
              <Link href="/iliski-raporu">Burç Uyumu Hesaplama</Link>
              <Link href="/burc-hesaplama">Burç Hesaplama</Link>
              <Link href="/yukselen-burc-hesaplama">Yükselen Burç Hesaplama</Link>
              <Link href="/ornek-rapor">Örnek Rapor</Link>
              {/* Raporunu bulamayan müşterinin kendi başına çözebildiği tek yer
                  burası. Satış kapansa bile durur: ödemesini yapmış birinin
                  ürününe erişmesi, dükkânın açık olmasına bağlı olamaz. */}
              <Link href="/raporumu-bul">Raporumu Bul</Link>
            </div>
          </div>

          <div>
            <p className="public-footer__col-title">Yasal</p>
            <div className="public-footer__links">
              <Link href="/about">Hakkımızda</Link>
              <Link href="/privacy">Gizlilik Politikası</Link>
              <Link href="/terms">Kullanım Koşulları</Link>
              {/* Play, magazadaki uygulamanin hesap silme adresinin
                  uygulama disindan da bulunabilir olmasini istiyor. */}
              <Link href="/hesap-sil">Hesap Silme</Link>
              {/* Required on every page of a site that sells, not just at
                  checkout — a buyer has to be able to find the contract before
                  they are asked to agree to it. Hidden while nothing is on
                  sale: the contract is filled from SELLER_*, and before those
                  are set it renders its gaps as "[EKSİK]" on purpose. That
                  marker is a message to the operator, not to a reader, and a
                  site that is not selling yet should not be linking a half
                  written contract from every page. */}
              {natalReportEnabled ? (
                <>
                  <Link href="/mesafeli-satis-sozlesmesi">Mesafeli Satış Sözleşmesi</Link>
                  <Link href="/teslimat-ve-iade">Teslimat ve İade</Link>
                </>
              ) : null}
              <Link href="/disclaimer">Sorumluluk Reddi</Link>
              <Link href="/cookie-policy">Çerez Politikası</Link>
              <Link href="/contact">İletişim</Link>
            </div>
          </div>
        </div>

        <div className="public-container" style={{ marginTop: "20px", paddingTop: "20px", borderTop: "1px solid var(--line)" }}>
          <p className="tiny-copy">
            © {new Date().getFullYear()} Astrova. Tüm içerikler bilgilendirme amaçlıdır; profesyonel tavsiye yerine geçmez.
          </p>
        </div>
      </footer>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Astrova",
          url: publicSiteUrl.replace(/\/$/, ""),
          inLanguage: "tr",
        }}
      />
      {/* Organization: Google'in "bu siteyi kim isletiyor" sorusunun cevabi.
          sameAs bos bir dizi olarak duruyordu -- hicbir sey soylemeyen bir
          alan. Logo ve iletisim noktasi ise gercekten var olan iki sey ve
          bilgi panelinde kullanilabiliyor. Uydurma sosyal hesap eklenmedi:
          olmayan bir profili bildirmek yapisal veriyi yanlis yapar. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Astrova",
          url: publicSiteUrl.replace(/\/$/, ""),
          logo: `${publicSiteUrl.replace(/\/$/, "")}/astrova-logo.png`,
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: supportEmail,
            availableLanguage: ["tr"],
          },
        }}
      />
    </div>
  );
}
