import type { Metadata } from "next";
import { SearchShell } from "@/components/search/search-shell";

export const metadata: Metadata = {
  title: "Ara",
  description: "Astrova'da kişi, oda ve içerik ara.",
  robots: { index: false, follow: false },
};

export default async function SearchPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ q?: string }> }>) {
  const { q } = await searchParams;

  return (
    <div className="page-stack">
      <SearchShell initialQuery={q ?? ""} />
    </div>
  );
}
