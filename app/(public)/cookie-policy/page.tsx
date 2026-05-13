import type { Metadata } from "next";
import { LegalPageContent } from "@/app/(public)/lib/legal-page";
import { getLegalPage } from "@/lib/content/legal-pages";
import { withPublicMetadata } from "@/lib/seo/public-seo";

const SLUG = "cookie-policy" as const;

export function generateMetadata(): Metadata {
  const page = getLegalPage(SLUG);
  return withPublicMetadata({ pathname: "/cookie-policy", title: page.title.tr, description: page.body.tr[0] ?? page.title.tr, ogType: "website" });
}

export default function Page() {
  return <LegalPageContent slug={SLUG} />;
}
