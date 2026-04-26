import type { Metadata } from "next";
import Link from "next/link";
import { redirectAuthenticatedUser } from "@/lib/auth/guards";
import { LoginForm } from "@/components/auth/login-form";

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
    <div className="auth-layout">
      <div className="page-stack form-shell form-shell--wide">
        <header className="page-header">
          <span className="eyebrow">Giriş</span>
          <h1 className="page-title">Astrova hesabınla giriş yap.</h1>
          <p className="page-copy">
            Web oturumun mobil uygulamadaki aynı hesap, aynı profil ve aynı topluluk verileriyle çalışır.
          </p>
        </header>
        <LoginForm nextPath={params.next ?? null} />
        <p className="muted">
          Hesabın yok mu? <Link href="/kayit-ol">Buradan kayıt ol</Link>.
        </p>
      </div>
      <aside className="card auth-aside">
        <span className="eyebrow">Astrova</span>
        <h2 className="section-title">Aynı kimlik, aynı topluluk.</h2>
        <p className="page-copy">
          Akışı oku, gönderilere yorum yap, arkadaşlarını gör ve tüm hareketlerini Astrova deneyimiyle senkron tut.
        </p>
        <div className="settings-list">
          <div className="settings-item">
            <strong>Gerçek topluluk</strong>
            <span className="muted">Webde yaptığın her paylaşım aynı topluluk akışına düşer.</span>
          </div>
          <div className="settings-item">
            <strong>Bildirimler</strong>
            <span className="muted">Beğeni, yorum ve arkadaşlık hareketleri her yerde görünür.</span>
          </div>
          <div className="settings-item">
            <strong>Mobil ilerleme</strong>
            <span className="muted">Yıldız seviyeni yükseltmek için Astrova mobil uygulamasında oyna.</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
