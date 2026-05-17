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

export default async function GirisPage({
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
        <h1 className="page-title">Hesabına giriş yap</h1>
        <p className="page-copy">Burç odaları, paylaşımların ve profilin burada seni bekliyor.</p>
      </header>
      <LoginForm nextPath={params.next ?? null} />
      <p className="muted">
        Hesabın yok mu? <Link href="/kayit-ol">Buradan kayıt ol</Link>.
      </p>
    </div>
  );
}
