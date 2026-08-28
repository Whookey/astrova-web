import type { MetadataRoute } from "next";
import { glossaryTerms } from "@/lib/content/public-content";
import { sellerIdentityComplete } from "@/lib/config/env";
import { legalPageSlugs } from "@/lib/content/legal-pages";
import { publicSiteUrl } from "@/lib/config/env";
import { zodiacSigns } from "@/lib/domain/astrova";

const topics = ["love", "career", "money"] as const;
const guidePeriods = ["weekly", "monthly", "yearly"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicSiteUrl.endsWith("/") ? publicSiteUrl.slice(0, -1) : publicSiteUrl;
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  // Hubs and tools — the highest-value entry points.
  entries.push(
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${base}/horoscope`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${base}/compatibility`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/zodiac`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/dogum-haritasi`, lastModified: now, changeFrequency: "monthly", priority: 0.95 },
    { url: `${base}/iliski-raporu`, lastModified: now, changeFrequency: "monthly", priority: 0.95 },
    { url: `${base}/ornek-rapor`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/burc-hesaplama`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/yukselen-burc-hesaplama`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/glossary`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  );

  // Satis sozlesmesi ve teslimat/iade sayfalari satici kimligi girilene kadar
  // haritada yok: govdeleri o ana kadar "[EKSIK]" satirlari tasiyor.
  const SATISA_BAGLI = new Set(["mesafeli-satis-sozlesmesi", "teslimat-ve-iade"]);

  for (const slug of legalPageSlugs) {
    if (SATISA_BAGLI.has(slug) && !sellerIdentityComplete) continue;
    entries.push({
      url: `${base}/${slug}`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    });
  }

  for (const sign of zodiacSigns) {
    entries.push(
      // Daily horoscopes change every day — the strongest recrawl signal on the site.
      {
        url: `${base}/horoscope/daily/${sign}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.9,
      },
      { url: `${base}/zodiac/${sign}`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
      { url: `${base}/zodiac/${sign}/traits`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
      { url: `${base}/compatibility/${sign}`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    );

    for (const topic of topics) {
      entries.push({
        url: `${base}/zodiac/${sign}/${topic}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }

    for (const period of guidePeriods) {
      entries.push({
        url: `${base}/guides/${sign}/${period}`,
        lastModified: now,
        changeFrequency: period === "weekly" ? "weekly" : "monthly",
        priority: 0.7,
      });
    }

    // All 144 pair pages.
    for (const other of zodiacSigns) {
      entries.push({
        url: `${base}/compatibility/${sign}/${other}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.65,
      });
    }
  }

  for (const term of glossaryTerms) {
    entries.push({
      url: `${base}/glossary/${term.slug}`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.6,
    });
  }

  return entries;
}
