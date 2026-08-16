import type { MetadataRoute } from "next";
import { publicSiteUrl } from "@/lib/config/env";

// Public content (horoscopes, compatibility, guides, tools, glossary, legal)
// is crawlable. The signed-in product surface is not: those pages are
// personalised, thin for search, or contain user data.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: [
          "/api/",
          "/admin",
          "/admin-error",
          "/analiz",
          "/gunluk-burcum",
          "/bildirimler",
          "/profil",
          "/u/",
          "/p/",
          "/giris",
          "/kayit-ol",
          "/odalar",
          "/burclar",
          "/mesajlar",
        ],
      },
    ],
    sitemap: `${publicSiteUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}
