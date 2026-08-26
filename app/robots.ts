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
        // Yalnizca hala var olan seyler. Uyelik ve topluluk mimarisi
        // kaldirildi; olmayan bir yolu yasaklamak, tarayiciya o yolun var
        // oldugunu soyleyen olu bir satirdan ibaret.
        disallow: ["/api/", "/rapor/"],
      },
    ],
    sitemap: `${publicSiteUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}
