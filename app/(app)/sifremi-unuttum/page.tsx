import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { redirectAuthenticatedUser } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Şifremi Unuttum",
  description: "Astrova hesabının şifresini sıfırla.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SifremiUnuttumPage() {
  await redirectAuthenticatedUser();

  return (
    <div className="page-stack form-shell auth-page-shell">
      <header className="page-header">
        <span className="eyebrow">Şifre sıfırlama</span>
        <h1 className="page-title">Şifreni mi unuttun?</h1>
        <p className="page-copy">
          E-posta adresini ya da kullanıcı adını gir, sana yeni şifre belirleme bağlantısı
          gönderelim.
        </p>
      </header>
      <ForgotPasswordForm />
      <p className="muted">
        Şifreni hatırladın mı? <Link href="/giris">Giriş yap</Link>.
      </p>
    </div>
  );
}
