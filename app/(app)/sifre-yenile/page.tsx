import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Yeni Şifre Belirle",
  description: "Astrova hesabın için yeni bir şifre belirle.",
  robots: {
    index: false,
    follow: false,
  },
};

// Reached only through the emailed recovery link, which /auth/confirm has
// already redeemed into a cookie session. Deliberately does NOT bounce signed-in
// visitors away the way /giris does — here being signed in is the whole point.
export default async function SifreYenilePage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

  if (!user) {
    return (
      <div className="page-stack form-shell auth-page-shell">
        <header className="page-header">
          <span className="eyebrow">Şifre sıfırlama</span>
          <h1 className="page-title">Bağlantı geçersiz</h1>
          <p className="page-copy">
            Bu sıfırlama bağlantısının süresi dolmuş ya da daha önce kullanılmış. Yeni bir
            bağlantı isteyip tekrar deneyebilirsin.
          </p>
        </header>
        <div className="card page-stack">
          <p className="muted">
            <Link href="/sifremi-unuttum">Yeni sıfırlama bağlantısı iste</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack form-shell auth-page-shell">
      <header className="page-header">
        <span className="eyebrow">Şifre sıfırlama</span>
        <h1 className="page-title">Yeni şifreni belirle</h1>
        <p className="page-copy">
          Yeni şifreni girdikten sonra hesabına bu şifreyle giriş yapacaksın.
        </p>
      </header>
      <ResetPasswordForm />
    </div>
  );
}
