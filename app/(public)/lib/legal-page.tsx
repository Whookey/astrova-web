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
        {/* A paragraph opening with "## " is a section heading. The short
            policy pages have no sections and are unaffected; the sales contract
            has a dozen numbered articles and is unreadable as a wall of
            paragraphs, which is the only reason this exists. */}
        {page.body.tr.map((paragraph) =>
          paragraph.startsWith("## ") ? (
            <h2 key={paragraph} className="section-title">
              {paragraph.slice(3)}
            </h2>
          ) : (
            <p key={paragraph} className="page-copy">{paragraph}</p>
          ),
        )}
      </article>
    </div>
  );
}
