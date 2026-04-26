import Link from "next/link";
import type { PublicLocale } from "@/lib/content/public-content";

export function PremiumCta({
  locale,
}: Readonly<{
  locale: PublicLocale;
}>) {
  return (
    <section className="card page-stack">
      <strong>{locale === "tr" ? "Premium Detaylı Analiz" : "Premium Detailed Analysis"}</strong>
      <p className="muted">
        {locale === "tr"
          ? "Kısa özetten daha derin bir kişisel rapor için premium akış yakında."
          : "A deeper personalized report beyond the short summary is coming in premium."}
      </p>
      <div className="inline-actions">
        <Link className="button" href="/giris?next=%2Fanaliz">
          {locale === "tr" ? "Uygulamada İncele" : "Open in App"}
        </Link>
      </div>
    </section>
  );
}

