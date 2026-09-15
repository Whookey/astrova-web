import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { ToolLinks } from "@/components/public/tool-links";
import { glossaryTerms } from "@/lib/content/public-content";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ term: string }> };

// Listedeki parametreler burcun/konunun tamami; disinda kalan bir deger
// gecerli bir sayfa degil. dynamicParams acikken Next bunlari istek aninda
// uretmeye calisiyordu: sayfa notFound() cagirsa bile yanit 200 donuyor ve
// arama motoru bunu "soft 404" olarak sayiyordu. Kapali olunca Next listede
// olmayan her parametreye render'a hic girmeden gercek 404 veriyor.
export const dynamicParams = false;

export async function generateStaticParams() {
  return glossaryTerms.map((term) => ({ term: term.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { term } = await params;
  const item = glossaryTerms.find((entry) => entry.slug === term);
  if (!item) return {};
  return withPublicMetadata({
    pathname: `/glossary/${item.slug}`,
    title: item.title.tr,
    description: item.description.tr,
  });
}

export default async function GlossaryTermPage({ params }: PageProps) {
  const { term } = await params;
  const item = glossaryTerms.find((entry) => entry.slug === term);
  if (!item) notFound();

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Sözlük", href: "/glossary" },
          { label: item.title.tr, href: `/glossary/${item.slug}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">{item.title.tr}</h1>
        <p className="page-copy">{item.description.tr}</p>
      </article>
      <ToolLinks />

    </div>
  );
}
