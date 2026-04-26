import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUserProfile } from "@/lib/queries/profiles";
import { MobileNav } from "./mobile-nav";
import { SignOutButton } from "./sign-out-button";

export async function SiteShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const currentProfile = await getCurrentUserProfile();

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">
        İçeriğe geç
      </a>
      <div className="shell__backdrop" aria-hidden="true" />
      <header className="shell__header">
        <div className="shell__header-inner">
          <Link href="/" className="brand">
            <span className="brand__mark">A</span>
            <span className="brand__copy">
              <span className="brand__eyebrow">Kozmik Topluluk</span>
              <span className="brand__title">Astrova</span>
            </span>
          </Link>
          <nav className="shell__nav" aria-label="Ana gezinme">
            <Link className="button--muted" href="/gunluk-burcum">
              Günlük Burcum
            </Link>
            <Link className="button--muted" href="/odalar">
              Burç Odaları
            </Link>
            <Link className="button--muted" href="/analiz">
              Detaylı Analiz
            </Link>
            <Link className="button--muted" href="/topluluk">
              Topluluk
            </Link>
            <Link className="button--muted" href="/bildirimler">
              Bildirimler
            </Link>
            {currentProfile ? (
              <>
                <Link className="button--ghost" href={`/u/${currentProfile.username}`}>
                  Profil
                </Link>
                <Suspense fallback={null}>
                  <SignOutButton />
                </Suspense>
              </>
            ) : (
              <>
                <Link className="button--muted" href="/giris">
                  Giriş Yap
                </Link>
                <Link className="button" href="/kayit-ol">
                  Kayıt Ol
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" className="shell__content">
        {children}
      </main>
      <footer className="shell__footer">
        <div className="footer-card footer-card--split">
          <p className="muted">
            Burcunla başla, yıldızını yükselt. Astrova web ve mobilde aynı hesap,
            aynı arkadaşlar ve aynı topluluk verileriyle çalışır.
          </p>
          <p className="tiny-copy">
            Özel alanlar korunur ve arama motorlarına açılmaz.
          </p>
        </div>
      </footer>
      <MobileNav currentUsername={currentProfile?.username ?? null} />
    </div>
  );
}
