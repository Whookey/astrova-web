import { SiteShell } from "@/components/layout/site-shell";

// No blanket `robots: noindex` here any more. This group also contains "/",
// which is the site's most important indexable page — a layout-level noindex
// kept the entire homepage out of search. Every genuinely private page in this
// group declares `robots: { index: false }` itself.

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <SiteShell>{children}</SiteShell>;
}
