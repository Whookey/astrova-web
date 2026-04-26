import type { Metadata } from "next";
import { publicSiteUrl } from "@/lib/config/env";
import { supportedLocales, type PublicLocale } from "@/lib/content/public-content";

function absoluteUrl(pathname: string) {
  const base = publicSiteUrl.endsWith("/") ? publicSiteUrl.slice(0, -1) : publicSiteUrl;
  return `${base}${pathname}`;
}

export function buildLocaleAlternates(locale: PublicLocale, pathnameAfterLocale: string) {
  const normalized = pathnameAfterLocale.startsWith("/")
    ? pathnameAfterLocale
    : `/${pathnameAfterLocale}`;
  const languages = Object.fromEntries(
    supportedLocales.map((item) => [item, `/${item}${normalized}`]),
  );

  return {
    canonical: `/${locale}${normalized}`,
    languages: {
      ...languages,
      "x-default": `/tr${normalized}`,
    },
  };
}

export function withPublicMetadata(args: {
  locale: PublicLocale;
  pathnameAfterLocale: string;
  title: string;
  description: string;
  imagePath?: string;
}): Metadata {
  const alternates = buildLocaleAlternates(args.locale, args.pathnameAfterLocale);
  const canonicalPath = alternates.canonical;
  const imagePath = args.imagePath ?? `/${args.locale}/opengraph-image`;

  return {
    title: args.title,
    description: args.description,
    alternates,
    openGraph: {
      title: args.title,
      description: args.description,
      type: "article",
      url: canonicalPath,
      siteName: "Astrova",
      locale: args.locale === "tr" ? "tr_TR" : "en_US",
      images: [imagePath],
    },
    twitter: {
      card: "summary_large_image",
      title: args.title,
      description: args.description,
      images: [imagePath],
    },
  };
}

export function toAbsolutePath(pathname: string) {
  return absoluteUrl(pathname);
}
