import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { redirectAuthenticatedUser } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Giriş Yap",
  description: "Gerçek Astrova hesabınla giriş yap ve toplulukta yerini al.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await redirectAuthenticatedUser();
  const params = await searchParams;

  return (
    <div className="page-stack form-shell auth-page-shell">
      <header className="page-header">
        <span className="eyebrow">Giriş</span>
        <h1 className="page-title">Astrova hesabınla giriş yap.</h1>
        <p className="page-copy">
          Web oturumun mobil uygulamadaki aynı hesap, aynı profil ve aynı topluluk
          verileriyle çalışır.
        </p>
      </header>
      <LoginForm nextPath={params.next ?? null} />
      <p className="muted">
        Hesabın yok mu? <Link href="/kayit-ol">Buradan kayıt ol</Link>.
      </p>
    </div>
  );
}
