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
          "/profil",
          "/settings/",
          "/u/",
          "/p/",
          "/giris",
          "/kayit-ol",
          "/login",
          "/register",
          "/odalar",
          "/topluluk",
          "/kesfet",
          "/explore",
          "/burclar",
          "/mesajlar",
        ],
      },
    ],
    sitemap: `${publicSiteUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}

