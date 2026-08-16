import Image from "next/image";
import Link from "next/link";
import { getCurrentUserProfile } from "@/lib/queries/profiles";
import { getViewerAuthState } from "@/lib/auth/viewer";
import { emailVerificationEnabled } from "@/lib/config/env";
import { EmailVerificationNotice } from "@/components/auth/email-verification-notice";
import { NotificationsPopover } from "@/components/notifications/notifications-popover";
import { MessagesLink } from "@/components/messages/messages-link";
import { MobileNav } from "./mobile-nav";
import { ProfileMenu } from "./profile-menu";
import { StreakChip } from "./streak-chip";
import { SearchTrigger } from "./search-trigger";

export async function SiteShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [currentProfile, viewer] = await Promise.all([
    getCurrentUserProfile(),
    getViewerAuthState(),
  ]);

  // Verification is optional, so this is a dismissible nudge rather than a gate.
  const showVerifyNotice =
    emailVerificationEnabled &&
    Boolean(currentProfile) &&
    Boolean(viewer.email) &&
    !viewer.emailVerified;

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
              <Image src="/astrova-logo.png" alt="Astrova logosu" width={42} height={42} priority style={{ width: "100%", height: "100%" }} />
            </span>
            <span className="brand__copy">
              <span className="brand__eyebrow">Astroloji</span>
              <span className="brand__title">Astrova</span>
            </span>
          </Link>
          {/* Unclassed links: .shell__nav a styles them, the same rule the
              public header uses. They carried .button--muted, which is sized
              for standalone actions — five of them in a row read as a toolbar
              and disagreed with the public header's bare-text nav. */}
          <nav className="shell__nav" aria-label="Ana gezinme">
            <Link href="/">Ana Sayfa</Link>
            {/* Tools first, community after. The community surface is the
                least developed part of the product, so promoting it above the
                things a visitor actually came for costs conversions. */}
            <Link href="/dogum-haritasi">Doğum Haritası</Link>
            <Link href="/horoscope">Günlük Yorum</Link>
            <Link href="/odalar">Burç Odaları</Link>
            <Link href="/analiz">Detaylı Analiz</Link>
          </nav>
          <div className="shell__actions">
            <SearchTrigger />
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
        {showVerifyNotice && viewer.email ? (
          <EmailVerificationNotice email={viewer.email} />
        ) : null}
        {children}
      </main>
      <MobileNav />
    </div>
  );
}
