import Link from "next/link";
import { FindReportForm } from "@/components/public/find-report-form";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { sellerEmail } from "@/lib/config/env";
import { siparisKoduOku } from "@/lib/orders/siparis-kurabiyesi";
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
  // Numara iki yerden gelebiliyor ve ikisi de aliciya hicbir sey yazdirmiyor:
  // siparis sayfasindaki baglanti (?kod=) ya da siparis verilirken tarayiciya
  // yazilan kurabiye. Sayfanin kendisi "numarani gir" diyordu, oysa alici o
  // numarayi hicbir yerde gormuyor -- gosterilmesi birakildi. Kurabiye
  // okunmadiginda bu sayfa, cevabini kimsenin bilmedigi bir sey soruyordu.
  const adresKodu =
    typeof kod === "string" && /^AST-[A-Z0-9]{6}$/.test(kod.toUpperCase())
      ? kod.toUpperCase()
      : "";
  const initialCode = adresKodu || (await siparisKoduOku()) || "";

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
          {initialCode
            ? "Siparişini tanıdık. Doğum tarihini yaz, raporunu açalım."
            : "Rapor bağlantın e-postana gitti. O posta spam klasörüne düştüyse, silindiyse ya da adresi yanlış yazdıysan buradan kendin ulaşabilirsin."}
        </p>

        <FindReportForm contactEmail={contact} initialCode={initialCode} />

        <p className="tiny-copy">
          Sipariş numaran <strong>AST-</strong> ile başlar; e-postanda ve raporun altında
          yazar. Siparişi bu tarayıcıdan verdiysen kutuya kendiliğinden gelir. Bulamıyorsan{" "}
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
