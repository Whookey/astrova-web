import type { MetadataRoute } from "next";
import { glossaryTerms } from "@/lib/content/public-content";
import { legalPageSlugs } from "@/lib/content/legal-pages";
import { publicSiteUrl } from "@/lib/config/env";
import { zodiacSigns } from "@/lib/domain/astrova";

const topics = ["love", "career", "money"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicSiteUrl.endsWith("/") ? publicSiteUrl.slice(0, -1) : publicSiteUrl;
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  entries.push(
    { url: `${base}/zodiac`, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/glossary`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  );

  for (const slug of legalPageSlugs) {
    entries.push({ url: `${base}/${slug}`, lastModified: now, changeFrequency: "yearly", priority: 0.4 });
  }

  for (const sign of zodiacSigns) {
    entries.push(
      { url: `${base}/zodiac/${sign}`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
      { url: `${base}/zodiac/${sign}/traits`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    );

    for (const topic of topics) {
      entries.push({ url: `${base}/zodiac/${sign}/${topic}`, lastModified: now, changeFrequency: "monthly", priority: 0.7 });
    }
  }

  for (const term of glossaryTerms) {
    entries.push({ url: `${base}/glossary/${term.slug}`, lastModified: now, changeFrequency: "yearly", priority: 0.6 });
  }

  return entries;
}
