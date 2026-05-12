import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { getLegalPage, type LegalSlug } from "@/lib/content/legal-pages";

export function LegalPageContent({ slug }: { slug: LegalSlug }) {
  const page = getLegalPage(slug);
  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: page.title.tr, href: `/${slug}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">{page.title.tr}</h1>
        {page.body.tr.map((paragraph) => (
          <p key={paragraph} className="page-copy">{paragraph}</p>
        ))}
      </article>
    </div>
  );
}
