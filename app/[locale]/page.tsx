import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/public/ad-slot";
import { JsonLd } from "@/components/public/json-ld";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getAllZodiacProfiles,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateStaticParams() {
  return supportedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: "/",
    title:
      safeLocale === "tr"
        ? "Günlük Burç Yorumları, Uyum Rehberleri ve Astroloji"
        : "Daily Horoscope, Compatibility Guides, and Astrology",
    description:
      safeLocale === "tr"
        ? "12 burç için günlük yorumlar, kişilik analizleri, uyum rehberleri ve Astrova topluluğu."
        : "Daily horoscopes, personality insights, compatibility guides, and the Astrova community — for all 12 zodiac signs.",
  });
}

function t(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

const signSymbols: Record<ZodiacSign, string> = {
  aries: "♈",
  taurus: "♉",
  gemini: "♊",
  cancer: "♋",
  leo: "♌",
  virgo: "♍",
  libra: "♎",
  scorpio: "♏",
  sagittarius: "♐",
  capricorn: "♑",
  aquarius: "♒",
  pisces: "♓",
};

const elementClass: Record<string, string> = {
  Ateş: "element-badge--fire",
  Fire: "element-badge--fire",
  Toprak: "element-badge--earth",
  Earth: "element-badge--earth",
  Hava: "element-badge--air",
  Air: "element-badge--air",
  Su: "element-badge--water",
  Water: "element-badge--water",
};

const features = (locale: PublicLocale) => [
  {
    icon: "🌙",
    title: t(locale, "Günlük Burç Yorumları", "Daily Horoscope Readings"),
    text: t(
      locale,
      "Her burç için güncel enerji, aşk, kariyer ve para odağı. Her gün taze içerik.",
      "Fresh daily energy, love, career, and money focus for every zodiac sign.",
    ),
  },
  {
    icon: "♎",
    title: t(locale, "Burç Uyum Rehberleri", "Zodiac Compatibility Guides"),
    text: t(
      locale,
      "12 burç arasındaki ilişki dinamiklerini incele. İletişim tarzı ve ortak alan önerileri.",
      "Explore relationship dynamics between all 12 signs — communication styles and shared strengths.",
    ),
  },
  {
    icon: "✦",
    title: t(locale, "Astrova Topluluğu", "Astrova Community"),
    text: t(
      locale,
      "Burç odaları, paylaşımlar, mesajlar ve yıldız seviyeleriyle astroloji topluluğuna katıl.",
      "Zodiac rooms, posts, messages, and star levels — join the astrology community.",
    ),
  },
  {
    icon: "📖",
    title: t(locale, "Kapsamlı Rehberler", "In-Depth Guides"),
    text: t(
      locale,
      "Haftalık, aylık ve yıllık rehberler; astroloji sözlüğü ve kişilik analizleri.",
      "Weekly, monthly, and yearly guides; astrology glossary and personality analysis.",
    ),
  },
];

const faqs = (locale: PublicLocale) => [
  {
    q: t(locale, "Astrova nedir?", "What is Astrova?"),
    a: t(
      locale,
      "Astrova, günlük burç yorumları, uyum rehberleri ve sosyal topluluk özelliklerini bir araya getiren bir astroloji platformudur.",
      "Astrova is an astrology platform combining daily horoscopes, compatibility guides, and social community features.",
    ),
  },
  {
    q: t(locale, "Günlük yorum içerikleri ne zaman güncellenir?", "When does daily horoscope content update?"),
    a: t(
      locale,
      "Günlük içerikler her gün güncellenir. Burucunu seçerek o günün genel enerjisini, aşk ve kariyer odağını okuyabilirsin.",
      "Daily content updates every day. Select your sign to read the day's general energy, love, and career focus.",
    ),
  },
  {
    q: t(locale, "Uyum puanları ne anlam ifade eder?", "What do compatibility scores mean?"),
    a: t(
      locale,
      "Uyum puanları iki burç arasındaki genel ilişki dinamiğini özetler. Bu puanlar eğlence ve farkındalık amaçlıdır; profesyonel tavsiye yerine geçmez.",
      "Compatibility scores summarize the general relationship dynamic between two signs. They are for awareness and entertainment, not professional advice.",
    ),
  },
  {
    q: t(locale, "Uygulamaya nasıl katılabilirim?", "How do I join the app?"),
    a: t(
      locale,
      "Ücretsiz kayıt olarak Astrova topluluğuna katılabilir, profilini oluşturabilir ve burç odalarına girebilirsin.",
      "Sign up for free to join the Astrova community, build your profile, and enter zodiac rooms.",
    ),
  },
];

export default async function LocaleHomePage({ params }: PageProps) {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const signs = getAllZodiacProfiles();

  return (
    <div className="page-stack">
      <PublicBreadcrumbs crumbs={[{ label: t(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` }]} />

      {/* Hero */}
      <section className="pub-hero">
        <div className="pub-hero__glow" aria-hidden="true" />
        <span className="eyebrow pub-hero__eyebrow">
          {t(safeLocale, "Astroloji & Topluluk", "Astrology & Community")}
        </span>
        <h1 className="pub-hero__title">
          {safeLocale === "tr" ? (
            <>Burçlar, yorumlar ve <em>Astrova</em> topluluğu</>
          ) : (
            <>Zodiac signs, horoscopes &amp; the <em>Astrova</em> community</>
          )}
        </h1>
        <p className="pub-hero__copy">
          {t(
            safeLocale,
            "12 burç için günlük içerikler, kişilik analizleri, uyum rehberleri ve sosyal topluluk özellikleri — hepsi tek yerde.",
            "Daily content, personality insights, compatibility guides, and social community features for all 12 zodiac signs — in one place.",
          )}
        </p>
        <div className="pub-hero__actions">
          <Link className="button" href={`/${safeLocale}/zodiac`}>
            {t(safeLocale, "Burcunu Keşfet", "Explore Zodiac Signs")}
          </Link>
          <Link className="button--ghost" href="/kayit-ol">
            {t(safeLocale, "Uygulamaya Katıl", "Join the App")}
          </Link>
        </div>
      </section>

      {/* Zodiac Signs Grid */}
      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">{t(safeLocale, "12 Burç", "12 Zodiac Signs")}</span>
          <h2 className="pub-section__title">{t(safeLocale, "Burcunu Seç", "Choose Your Sign")}</h2>
          <p className="pub-section__copy">
            {t(
              safeLocale,
              "Her burç için kişilik analizi, günlük yorum, uyum rehberi ve kariyer içerikleri.",
              "Personality analysis, daily horoscope, compatibility guide, and career content for every sign.",
            )}
          </p>
        </div>
        <div className="sign-grid">
          {signs.map((item) => {
            const elementKey = item.element[safeLocale];
            const elemClass = elementClass[elementKey] ?? "element-badge--air";
            return (
              <Link
                key={item.sign}
                href={`/${safeLocale}/zodiac/${item.sign}`}
                className="sign-card"
              >
                <span className="sign-card__symbol" aria-hidden="true">
                  {signSymbols[item.sign]}
                </span>
                <p className="sign-card__name">{item.names[safeLocale]}</p>
                <span className={`element-badge ${elemClass}`}>{elementKey}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Daily Horoscope CTA */}
      <section className="card pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">🌙 {t(safeLocale, "Günlük Yorum", "Daily Horoscope")}</span>
          <h2 className="pub-section__title">
            {t(safeLocale, "Bugün ne diyor yıldızlar?", "What do the stars say today?")}
          </h2>
          <p className="pub-section__copy">
            {t(
              safeLocale,
              "Her gün güncellenen içeriklerle burcunun genel enerjisini, aşk ve kariyer odağını oku.",
              "Read your sign's general energy, love focus, and career outlook — updated daily.",
            )}
          </p>
        </div>
        <div className="sign-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
          {signs.slice(0, 8).map((item) => (
            <Link
              key={item.sign}
              href={`/${safeLocale}/horoscope/daily/${item.sign}`}
              className="sign-card"
              style={{ flexDirection: "row", alignItems: "center", gap: "10px" }}
            >
              <span className="sign-card__symbol" aria-hidden="true" style={{ fontSize: "1.1rem", width: "36px", height: "36px" }}>
                {signSymbols[item.sign]}
              </span>
              <p className="sign-card__name">{item.names[safeLocale]}</p>
            </Link>
          ))}
        </div>
        <div>
          <Link className="button--ghost" href={`/${safeLocale}/zodiac`}>
            {t(safeLocale, "Tüm burçları gör →", "View all signs →")}
          </Link>
        </div>
      </section>

      <AdSlot slotId="public-home-top" />

      {/* Why Astrova */}
      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">{t(safeLocale, "Neden Astrova?", "Why Astrova?")}</span>
          <h2 className="pub-section__title">
            {t(safeLocale, "Tek platformda her şey", "Everything in one platform")}
          </h2>
        </div>
        <div className="why-grid">
          {features(safeLocale).map((f) => (
            <div key={f.title} className="why-card">
              <span className="why-card__icon" aria-hidden="true">{f.icon}</span>
              <div className="why-card__body">
                <p className="why-card__title">{f.title}</p>
                <p className="why-card__text">{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Community Showcase */}
      <section className="pub-section community-showcase">
        <div className="pub-section__head">
          <span className="eyebrow">✦ {t(safeLocale, "Astrova Topluluğu", "Astrova Community")}</span>
          <h2 className="pub-section__title">
            {t(
              safeLocale,
              "Sadece burç okuma değil — paylaş, bağlan, oyna",
              "More than horoscopes — share, connect, and play",
            )}
          </h2>
          <p className="pub-section__copy">
            {t(
              safeLocale,
              "Astrova sosyal bir astroloji platformu. Burcuna özel odaya gir, toplulukla içerik paylaş, özel mesajlaş ve yıldız seviyeni yükselt.",
              "Astrova is a social astrology platform. Enter your zodiac room, share with the community, send messages, and level up your star rank.",
            )}
          </p>
        </div>

        {/* 6 community features */}
        <div className={`why-grid why-grid--3`}>
          <div className="why-card">
            <span className="why-card__icon" aria-hidden="true">🏠</span>
            <div className="why-card__body">
              <p className="why-card__title">{t(safeLocale, "Burç Odaları", "Zodiac Rooms")}</p>
              <p className="why-card__text">
                {t(
                  safeLocale,
                  "12 burca özel sohbet odaları. Kendi burcundaki insanlarla günlük paylaşımlar yap ve odanın enerjisini hisset.",
                  "Chat rooms for all 12 signs. Share daily posts with people in your sign and feel the room's energy.",
                )}
              </p>
            </div>
          </div>

          <div className="why-card">
            <span className="why-card__icon" aria-hidden="true">📱</span>
            <div className="why-card__body">
              <p className="why-card__title">{t(safeLocale, "Topluluk Akışı", "Community Feed")}</p>
              <p className="why-card__text">
                {t(
                  safeLocale,
                  "Fotoğraf ve metin paylaşımı, beğeni ve yorum sistemi. Keşfet sayfasıyla yeni insanlar bul.",
                  "Photo and text posts, likes and comments. Discover new people through the Explore page.",
                )}
              </p>
            </div>
          </div>

          <div className="why-card">
            <span className="why-card__icon" aria-hidden="true">💬</span>
            <div className="why-card__body">
              <p className="why-card__title">{t(safeLocale, "Direkt Mesaj", "Direct Messages")}</p>
              <p className="why-card__text">
                {t(
                  safeLocale,
                  "Başka kullanıcılarla özel konuşmalar başlat. Fotoğraf paylaş, yazışmaları takip et.",
                  "Start private conversations with other users. Share photos and track your messages.",
                )}
              </p>
            </div>
          </div>

          <div className="why-card">
            <span className="why-card__icon" aria-hidden="true">⭐</span>
            <div className="why-card__body">
              <p className="why-card__title">{t(safeLocale, "Yıldız Seviyeleri", "Star Levels")}</p>
              <p className="why-card__text">
                {t(
                  safeLocale,
                  "Her paylaşım ve etkileşimde XP kazan. Rozet topla, yıldız seviyeni yükselt ve profilinde göster.",
                  "Earn XP from every post and interaction. Collect badges, level up, and showcase them on your profile.",
                )}
              </p>
            </div>
          </div>

          <div className="why-card">
            <span className="why-card__icon" aria-hidden="true">🎯</span>
            <div className="why-card__body">
              <p className="why-card__title">{t(safeLocale, "Düello & Oyun", "Duels & Game")}</p>
              <p className="why-card__text">
                {t(
                  safeLocale,
                  "Diğer kullanıcılarla astroloji bilgi düellosuna gir. Sıralamada yüksel, meydan oku.",
                  "Challenge other users to astrology duels. Climb the leaderboard and accept new challenges.",
                )}
              </p>
            </div>
          </div>

          <div className="why-card">
            <span className="why-card__icon" aria-hidden="true">🔮</span>
            <div className="why-card__body">
              <p className="why-card__title">{t(safeLocale, "Kişisel Analiz", "Personal Analysis")}</p>
              <p className="why-card__text">
                {t(
                  safeLocale,
                  "Burcuna özel kişiselleştirilmiş günlük analiz. Genel enerji, aşk, kariyer ve para odağı.",
                  "Personalized daily analysis for your sign — general energy, love, career, and money focus.",
                )}
              </p>
            </div>
          </div>
        </div>

        {/* CTA block */}
        <div className="app-cta-block">
          <h2 className="app-cta-block__title">
            {t(safeLocale, "Hemen katıl, ücretsiz", "Join now — it's free")}
          </h2>
          <p className="app-cta-block__copy">
            {t(
              safeLocale,
              "Astrova topluluğunda profil oluştur, burcuna özel odaya gir ve başlamak için tek bir adım at.",
              "Create a profile on Astrova, enter your zodiac room, and take one step to get started.",
            )}
          </p>
          <div className="app-cta-block__actions">
            <Link className="button" href="/kayit-ol">
              {t(safeLocale, "Ücretsiz Kayıt Ol", "Sign Up Free")}
            </Link>
            <Link className="button--ghost" href="/giris">
              {t(safeLocale, "Giriş Yap", "Sign In")}
            </Link>
          </div>
        </div>
      </section>

      {/* Compatibility teaser */}
      <section className="card pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">♎ {t(safeLocale, "Burç Uyumu", "Zodiac Compatibility")}</span>
          <h2 className="pub-section__title">
            {t(safeLocale, "Hangi burcuyla daha uyumlusun?", "Which sign are you most compatible with?")}
          </h2>
          <p className="pub-section__copy">
            {t(
              safeLocale,
              "12 burç arasındaki uyum puanlarını ve ilişki dinamiklerini incele.",
              "Explore compatibility scores and relationship dynamics between all 12 zodiac signs.",
            )}
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          {(["aries", "taurus", "gemini", "cancer", "leo", "virgo"] as ZodiacSign[]).map((sign) => (
            <Link
              key={sign}
              href={`/${safeLocale}/compatibility/${sign}/libra`}
              className="button--muted"
              style={{ gap: "6px" }}
            >
              <span aria-hidden="true">{signSymbols[sign]}</span>{" "}
              {signs.find((s) => s.sign === sign)?.names[safeLocale]}
            </Link>
          ))}
          <Link className="button--ghost" href={`/${safeLocale}/compatibility/aries/libra`}>
            {t(safeLocale, "Uyum rehberini gör →", "Explore compatibility →")}
          </Link>
        </div>
      </section>

      {/* SEO Content */}
      <section className="seo-block">
        <h2>{t(safeLocale, "Astroloji Nedir?", "What Is Astrology?")}</h2>
        <p>
          {t(
            safeLocale,
            "Astroloji, gök cisimlerinin hareketleri ve konumlarını insanların yaşamlarıyla ilişkilendiren kadim bir ilgi alanıdır. Güneş, Ay ve gezegenlerin mevsimleri, dönemleri ve insan deneyimiyle nasıl örtüştüğünü inceler.",
            "Astrology is an ancient field of interest that relates the movements and positions of celestial bodies to human life. It examines how the sun, moon, and planets correspond to seasons, cycles, and human experience.",
          )}
        </p>
        <p>
          {t(
            safeLocale,
            "Astrova'da sunulan içerikler bilgilendirme amaçlıdır. Burç yorumları kişilik farkındalığı, ilişki dinamikleri ve günlük enerji takibi için bir çerçeve sunar; profesyonel tavsiye yerine geçmez.",
            "Content on Astrova is for informational purposes. Horoscope readings offer a framework for personality awareness, relationship dynamics, and daily energy — not a substitute for professional advice.",
          )}
        </p>
        <h3>{t(safeLocale, "Burç Uyumu Nasıl Çalışır?", "How Does Zodiac Compatibility Work?")}</h3>
        <p>
          {t(
            safeLocale,
            "Burç uyumu, iki kişinin güneş burçları arasındaki geleneksel astroloji ilişkisine dayanır. Element uyumu (ateş-hava, toprak-su gibi) ve modalite farklılıkları dinamiği şekillendirir. Uyum rehberleri ilişki içgörüsü için kullanılabilir; kesin sonuç değil.",
            "Zodiac compatibility is based on the traditional astrological relationship between two people's sun signs. Element harmony (fire-air, earth-water) and modality differences shape dynamics. Compatibility guides offer relationship insight — not definitive outcomes.",
          )}
        </p>
      </section>

      {/* FAQ */}
      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">{t(safeLocale, "Sık Sorulanlar", "FAQ")}</span>
          <h2 className="pub-section__title">
            {t(safeLocale, "Merak edilenler", "Frequently asked questions")}
          </h2>
        </div>
        <div className="page-stack" style={{ gap: "10px" }}>
          {faqs(safeLocale).map((item) => (
            <article key={item.q} className="settings-item">
              <strong>{item.q}</strong>
              <span className="muted">{item.a}</span>
            </article>
          ))}
        </div>
      </section>

      <NewsletterForm locale={safeLocale} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: t(safeLocale, "Burçlar", "Zodiac Signs"),
          itemListElement: signs.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.names[safeLocale],
            url: `/${safeLocale}/zodiac/${item.sign}`,
          })),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs(safeLocale).map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }}
      />
    </div>
  );
}
