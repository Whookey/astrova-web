import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";
import { redirectAuthenticatedUser } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Kayıt Ol",
  description: "Astrova hesabını oluştur ve topluluğa katıl.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function KayitOlPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await redirectAuthenticatedUser();
  const params = await searchParams;

  return (
    <div className="page-stack form-shell auth-page-shell">
      <header className="page-header">
        <span className="eyebrow">Kayıt</span>
        <h1 className="page-title">Astrova&apos;ya katıl</h1>
        <p className="page-copy">Kısa bir profil oluştur, burcunu seç ve toplulukta yerini al.</p>
      </header>
      <RegisterForm nextPath={params.next ?? null} />
      <p className="muted">
        Zaten hesabın var mı? <Link href="/giris">Giriş yap</Link>.
      </p>
    </div>
  );
}
