import Link from "next/link";
import { JsonLd } from "./json-ld";

type Crumb = {
  label: string;
  href: string;
};

export function PublicBreadcrumbs({
  crumbs,
}: Readonly<{
  crumbs: Crumb[];
}>) {
  const itemListElement = crumbs.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.label,
    item: item.href,
  }));

  return (
    <>
      <nav className="tiny-copy" aria-label="Breadcrumb">
        {crumbs.map((item, index) => (
          <span key={item.href}>
            {index > 0 ? " / " : ""}
            {index === crumbs.length - 1 ? (
              item.label
            ) : (
              <Link href={item.href}>{item.label}</Link>
            )}
          </span>
        ))}
      </nav>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement,
        }}
      />
    </>
  );
}

