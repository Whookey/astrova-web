import type { MetadataRoute } from "next";
import {
  glossaryTerms,
  supportedLocales,
  type GuidePeriod,
} from "@/lib/content/public-content";
import { legalPageSlugs } from "@/lib/content/legal-pages";
import { publicSiteUrl } from "@/lib/config/env";
import { zodiacSigns } from "@/lib/domain/astrova";

const periods: GuidePeriod[] = ["weekly", "monthly", "yearly"];
const topics = ["love", "career", "money"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicSiteUrl.endsWith("/") ? publicSiteUrl.slice(0, -1) : publicSiteUrl;
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of supportedLocales) {
    entries.push({
      url: `${base}/${locale}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    });

    entries.push({
      url: `${base}/${locale}/zodiac`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    });

    entries.push({
      url: `${base}/${locale}/glossary`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    });

    for (const slug of legalPageSlugs) {
      entries.push({
        url: `${base}/${locale}/${slug}`,
        lastModified: now,
        changeFrequency: "yearly",
        priority: 0.5,
      });
    }

    for (const sign of zodiacSigns) {
      entries.push(
        {
          url: `${base}/${locale}/zodiac/${sign}`,
          lastModified: now,
          changeFrequency: "weekly",
          priority: 0.8,
        },
        {
          url: `${base}/${locale}/zodiac/${sign}/traits`,
          lastModified: now,
          changeFrequency: "monthly",
          priority: 0.7,
        },
        {
          url: `${base}/${locale}/horoscope/daily/${sign}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.8,
        },
      );

      for (const topic of topics) {
        entries.push({
          url: `${base}/${locale}/zodiac/${sign}/${topic}`,
          lastModified: now,
          changeFrequency: "monthly",
          priority: 0.7,
        });
      }

      for (const period of periods) {
        entries.push({
          url: `${base}/${locale}/guides/${sign}/${period}`,
          lastModified: now,
          changeFrequency: period === "weekly" ? "weekly" : "monthly",
          priority: 0.7,
        });
      }
    }

    for (const left of zodiacSigns) {
      for (const right of zodiacSigns) {
        entries.push({
          url: `${base}/${locale}/compatibility/${left}/${right}`,
          lastModified: now,
          changeFrequency: "monthly",
          priority: 0.6,
        });
      }
    }

    for (const term of glossaryTerms) {
      entries.push({
        url: `${base}/${locale}/glossary/${term.slug}`,
        lastModified: now,
        changeFrequency: "yearly",
        priority: 0.6,
      });
    }
  }

  return entries;
}
