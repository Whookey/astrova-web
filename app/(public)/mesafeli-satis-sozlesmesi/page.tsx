import type { Metadata } from "next";
import { LegalPageContent } from "@/app/(public)/lib/legal-page";
import { sellerIdentityComplete } from "@/lib/config/env";
import { getLegalPage } from "@/lib/content/legal-pages";
import { withPublicMetadata } from "@/lib/seo/public-seo";

const SLUG = "mesafeli-satis-sozlesmesi" as const;

export function generateMetadata(): Metadata {
  const page = getLegalPage(SLUG);
  return withPublicMetadata({
    pathname: `/${SLUG}`,
    title: page.title.tr,
    description: page.body.tr[0] ?? page.title.tr,
    ogType: "website",
    // SELLER_* doldurulmadan sozlesme govdesinde "[EKSIK]" yaziyor.
    // O isaret isletmeciye yazilmis bir not; arama sonucunda gorunmesi
    // hem satici hem okuyucu icin kotu.
    noindex: !sellerIdentityComplete,
  });
}

export default function Page() {
  return <LegalPageContent slug={SLUG} />;
}
