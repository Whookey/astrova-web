import Link from "next/link";
import { publicAffiliateLinks, publicEnableAffiliate } from "@/lib/config/env";
import type { PublicLocale } from "@/lib/content/public-content";

export function AffiliateBlock({
  locale,
}: Readonly<{
  locale: PublicLocale;
}>) {
  if (!publicEnableAffiliate || publicAffiliateLinks.length === 0) {
    return null;
  }

  return (
    <section className="card page-stack">
      <strong>{locale === "tr" ? "Önerilen Partner İçerikleri" : "Recommended Partner Resources"}</strong>
      <p className="tiny-copy">
        {locale === "tr"
          ? "Bazı bağlantılar iş ortaklığı bağlantısı olabilir."
          : "Some links may be affiliate partner links."}
      </p>
      <div className="inline-actions">
        {publicAffiliateLinks.map((href, index) => (
          <Link key={href} href={href} className="button--ghost" target="_blank" rel="nofollow sponsored noopener">
            {locale === "tr" ? `Partner Kaynak ${index + 1}` : `Partner Resource ${index + 1}`}
          </Link>
        ))}
      </div>
    </section>
  );
}

