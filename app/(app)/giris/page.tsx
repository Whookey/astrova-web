import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { redirectAuthenticatedUser } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Giriş Yap",
  description: "Hesabına gir ve Astrova'da kaldığın yerden devam et.",
  robots: {
    index: false,
    follow: false,
  },
};

// Messages for the failure modes /auth/confirm can redirect here with. Kept
// deliberately vague: an expired link and an unknown token look the same to the
// visitor so the page cannot be used to probe which tokens exist.
const linkErrors: Record<string, string> = {
  "gecersiz-baglanti": "Bağlantı geçersiz görünüyor. Yeni bir bağlantı isteyip tekrar dene.",
  "baglanti-suresi-doldu":
    "Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı iste.",
  servis: "Servise şu anda ulaşılamıyor. Birazdan tekrar dene.",
};

export default async function GirisPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; hata?: string }>;
}) {
  await redirectAuthenticatedUser();
  const params = await searchParams;
  const linkError = params.hata ? linkErrors[params.hata] : undefined;

  return (
    <div className="page-stack form-shell auth-page-shell">
      <header className="page-header">
        <span className="eyebrow">Giriş</span>
        <h1 className="page-title">Hesabına giriş yap</h1>
        <p className="page-copy">Burç odaları, paylaşımların ve profilin burada seni bekliyor.</p>
      </header>
      {linkError ? (
        <p className="message--error" role="alert">
          {linkError}
        </p>
      ) : null}
      <LoginForm nextPath={params.next ?? null} />
      <p className="muted">
        <Link href="/sifremi-unuttum">Şifremi unuttum</Link>
      </p>
      <p className="muted">
        Hesabın yok mu? <Link href="/kayit-ol">Buradan kayıt ol</Link>.
      </p>
    </div>
  );
}
