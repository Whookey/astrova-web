import Image from "next/image";
import Link from "next/link";
import { getCurrentUserProfile } from "@/lib/queries/profiles";
import { NotificationsPopover } from "@/components/notifications/notifications-popover";
import { MessagesLink } from "@/components/messages/messages-link";
import { MobileNav } from "./mobile-nav";
import { ProfileMenu } from "./profile-menu";
import { StreakChip } from "./streak-chip";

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
          <Link href="/" className="brand" aria-label="Ana Sayfa">
            <span className="brand__mark brand__mark--image">
              <Image src="/astrova-logo.png" alt="Astrova logosu" width={42} height={42} priority />
            </span>
            <span className="brand__copy">
              <span className="brand__eyebrow">Kozmik Topluluk</span>
              <span className="brand__title">Astrova</span>
            </span>
          </Link>
          <nav className="shell__nav" aria-label="Ana gezinme">
            <Link className="button--muted" href="/">
              Ana Sayfa
            </Link>
            <Link className="button--muted" href="/odalar">
              Burç Odaları
            </Link>
            <Link className="button--muted" href="/burclar">
              Burçlar
            </Link>
            <Link className="button--muted" href="/analiz">
              Detaylı Analiz
            </Link>
          </nav>
          <div className="shell__actions">
            <Link className="shell__search-btn" href="/ara" aria-label="Ara">
              🔍
            </Link>
            {currentProfile ? (
              <>
                <StreakChip />
                <MessagesLink />
                <NotificationsPopover />
                <ProfileMenu username={currentProfile.username} />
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
          </div>
        </div>
      </header>
      <main id="main-content" className="shell__content">
        {children}
      </main>
      <footer className="shell__footer">
        <div className="footer-card footer-card--split">
          <p className="muted">
            Günlük yorumunu oku, Burç Odaları’na katıl ve toplulukla bağlantıda kal.
          </p>
          <p className="tiny-copy">Hesabınla ilgili alanlar yalnızca giriş yapanlara açıktır.</p>
        </div>
      </footer>
      <MobileNav />
    </div>
  );
}
