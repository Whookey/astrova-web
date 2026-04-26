import type { Metadata } from "next";
import Link from "next/link";
import { redirectAuthenticatedUser } from "@/lib/auth/guards";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Kayıt Ol",
  description: "Web ve mobilde çalışan gerçek Astrova hesabını oluştur.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await redirectAuthenticatedUser();
  const params = await searchParams;

  return (
    <div className="auth-layout">
      <div className="page-stack form-shell form-shell--wide">
        <header className="page-header">
          <span className="eyebrow">Kayıt</span>
          <h1 className="page-title">Tek hesapla web ve mobilde yerini al.</h1>
          <p className="page-copy">
            Kaydın doğrudan Astrova&apos;nın mevcut hesap ve profil altyapısına yazılır.
          </p>
        </header>
        <RegisterForm nextPath={params.next ?? null} />
        <p className="muted">
          Zaten hesabın var mı? <Link href="/giris">Giriş yap</Link>.
        </p>
      </div>
      <aside className="card auth-aside">
        <span className="eyebrow">Başlangıç</span>
        <h2 className="section-title">Burcunla başla, yıldızını yükselt.</h2>
        <p className="page-copy">
          Profilini bir kez oluştur, sonra topluluk, arkadaşlık, yorum ve bildirimlerde aynı kimlikle devam et.
        </p>
        <div className="settings-list">
          <div className="settings-item">
            <strong>Kullanıcı adı</strong>
            <span className="muted">
              Aynı kurallar, gerçek uygunluk kontrolü ve mobildeki bekleme süresi.
            </span>
          </div>
          <div className="settings-item">
            <strong>Burç kimliği</strong>
            <span className="muted">
              Doğum tarihin, Astrova genelinde kullanılan burcunu belirler.
            </span>
          </div>
          <div className="settings-item">
            <strong>Gerçek profil</strong>
            <span className="muted">Burada ayrı bir web hesabı oluşturulmaz.</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
