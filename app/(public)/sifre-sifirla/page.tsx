import { PasswordReset } from "@/components/public/password-reset";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Astrova uygulamasının şifre sıfırlama adımı.
//
// Aramada işi yok: bir akışın içindeki kurtarma adımı ve buraya yalnızca
// e-postadaki bağlantıdan geliniyor. Sayfanın web'de olmasının sebebi pratik —
// kişi şifresini genellikle e-postasını açtığı yerde sıfırlıyor ve uygulamayı
// silmiş bile olabilir.
export const metadata = withPublicMetadata({
  pathname: "/sifre-sifirla",
  title: "Şifre sıfırlama",
  description: "Astrova hesabının şifresini yenile.",
  noindex: true,
});

export default function Page() {
  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Şifre sıfırlama", href: "/sifre-sifirla" },
        ]}
      />

      <article className="card page-stack">
        <h1 className="page-title">Yeni şifreni belirle</h1>
        <p className="page-copy">
          Astrova uygulamasındaki hesabın için yeni bir şifre seç. Kaydettikten sonra
          uygulamaya bu şifreyle giriş yapabilirsin.
        </p>

        <PasswordReset />
      </article>
    </div>
  );
}
