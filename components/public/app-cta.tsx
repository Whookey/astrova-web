import Link from "next/link";

// Conversion block placed at the bottom of every public content page. The
// public pages are the traffic entry point; this is the one consistent path
// from "I read a horoscope" to "I have an account".
export function AppCta({
  title = "Yorumun her sabah hazır olsun",
  description = "Astrova'ya katıl; kendi burcunun günlük analizini, burç odalarını ve topluluğu tek yerden takip et.",
}: Readonly<{ title?: string; description?: string }>) {
  return (
    <section className="cta-card">
      <div className="cta-card__copy">
        <h2 className="cta-card__title">{title}</h2>
        <p className="cta-card__text">{description}</p>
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
  );
}
