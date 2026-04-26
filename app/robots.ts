import type { MetadataRoute } from "next";
import { publicSiteUrl } from "@/lib/config/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/tr/", "/en/", "/sitemap.xml"],
        disallow: [
          "/api/",
          "/analiz",
          "/gunluk-burcum",
          "/notifications",
          "/bildirimler",
          "/profil/",
          "/settings/",
          "/u/",
          "/p/",
        ],
      },
    ],
    sitemap: `${publicSiteUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}

