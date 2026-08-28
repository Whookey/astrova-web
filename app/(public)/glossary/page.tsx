import type { Metadata } from "next";
import Link from "next/link";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { ToolLinks } from "@/components/public/tool-links";
import { glossaryTerms } from "@/lib/content/public-content";
import { withPublicMetadata } from "@/lib/seo/public-seo";

export const metadata: Metadata = withPublicMetadata({
  pathname: "/glossary",
  title: "Astroloji Sözlüğü — Temel Kavramlar",
  description: "Yükselen burç, ay burcu, elementler, modaliteler ve temel astroloji kavramları.",
  ogType: "website",
});

const termIcons: Record<string, string> = {
  "yukselen-burc": "↑", "ay-burcu": "🌙", "elementler": "✦", "modaliteler": "⟳",
};

export default function GlossaryPage() {
  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Sözlük", href: "/glossary" },
        ]}
      />
      <section className="pub-section">
        <div className="pub-section__head">
          <span className="eyebrow">📖 Terimler</span>
          <h1 className="pub-section__title" style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}>
            Astroloji Sözlüğü
          </h1>
          <p className="pub-section__copy">Astrolojide sıkça geçen temel kavramların kısa ve anlaşılır açıklamaları.</p>
        </div>
        <div className="why-grid">
          {glossaryTerms.map((term) => (
            <Link key={term.slug} href={`/glossary/${term.slug}`} className="why-card" style={{ textDecoration: "none" }}>
              <span className="why-card__icon" aria-hidden="true">{termIcons[term.slug] ?? "✦"}</span>
              <div className="why-card__body">
                <p className="why-card__title">{term.title.tr}</p>
                <p className="why-card__text">{term.description.tr}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="seo-block">
        <h2>Astroloji Terimleri Neden Önemli?</h2>
        <p>
          Astroloji içeriklerini daha doğru yorumlayabilmek için güneş burcu, ay burcu, yükselen burç ve elementler
          gibi temel kavramları bilmek faydalıdır. Bu sözlük, astroloji yolculuğuna yeni başlayanlar için kısa bir referans sunmaktadır.
        </p>
      </section>
      <ToolLinks />

    </div>
  );
}
