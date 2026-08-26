import Link from "next/link";
import { FindReportForm } from "@/components/public/find-report-form";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { sellerEmail } from "@/lib/config/env";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Raporun ikinci kapısı. Arama sonuçlarında işi yok — bir akışın içindeki
// kurtarma adımı — ama bağlantısı e-postalarda ve sipariş sayfasında duruyor.
export const metadata = withPublicMetadata({
  pathname: "/raporumu-bul",
  title: "Raporumu bul",
  description: "Sipariş numaran ve doğum tarihinle raporuna yeniden ulaş.",
  noindex: true,
});

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<{ kod?: string }> }>) {
  const { kod } = await searchParams;
  const contact = sellerEmail || "iletisim@emoftware.com";
  // Siparis sayfasindan gelen numara kutuya dolu gelir; alici tek alan doldurur.
  const initialCode =
    typeof kod === "string" && /^AST-[A-Z0-9]{6}$/.test(kod.toUpperCase())
      ? kod.toUpperCase()
      : "";

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Raporumu bul", href: "/raporumu-bul" },
        ]}
      />

      <article className="card page-stack">
        <h1 className="page-title">Raporumu bul</h1>
        <p className="page-copy">
          Rapor bağlantın e-postana gitti. O posta spam klasörüne düştüyse, silindiyse ya da
          adresi yanlış yazdıysan buradan kendin ulaşabilirsin: sipariş numaran ve doğum
          tarihin yeterli.
        </p>

        <FindReportForm contactEmail={contact} initialCode={initialCode} />

        <p className="tiny-copy">
          Sipariş numaran <strong>AST-</strong> ile başlar ve ödeme sonrası ekranda,
          e-postanda ve raporun altında yazar. Bulamıyorsan{" "}
          <a href={`mailto:${contact}`}>{contact}</a> adresine yaz; siparişini doğum tarihinle
          buluruz.
        </p>

        <div className="inline-actions">
          <Link className="button--ghost" href="/dogum-haritasi">
            Doğum haritası sayfası
          </Link>
          <Link className="button--ghost" href="/ornek-rapor">
            Örnek raporu gör
          </Link>
        </div>
      </article>
    </div>
  );
}
