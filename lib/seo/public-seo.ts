import type { Metadata } from "next";
import { publicSiteUrl } from "@/lib/config/env";

function absoluteUrl(pathname: string) {
  const base = publicSiteUrl.endsWith("/") ? publicSiteUrl.slice(0, -1) : publicSiteUrl;
  return `${base}${pathname}`;
}

export function withPublicMetadata(args: {
  pathname: string;
  title: string;
  description: string;
  imagePath?: string;
  ogType?: "website" | "article";
}): Metadata {
  const imagePath = args.imagePath ?? `/opengraph-image`;
  const ogType = args.ogType ?? "article";

  return {
    title: args.title,
    description: args.description,
    alternates: {
      canonical: args.pathname,
    },
    openGraph: {
      title: args.title,
      description: args.description,
      type: ogType,
      url: args.pathname,
      siteName: "Astrova",
      locale: "tr_TR",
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
