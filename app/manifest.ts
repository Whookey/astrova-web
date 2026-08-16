import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Astrova — Doğum Haritası ve Burç Yorumları",
    short_name: "Astrova",
    description:
      "Doğum haritanı ücretsiz çıkar, günlük burç yorumunu ve burç uyumunu gör.",
    start_url: "/",
    display: "standalone",
    background_color: "#070816",
    theme_color: "#070816",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/astrova-logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/astrova-logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
    categories: ["social", "lifestyle", "entertainment"],
    lang: "tr",
    shortcuts: [
      {
        name: "Ana Sayfa",
        url: "/",
        description: "Topluluk akışına dön",
      },
      {
        name: "Günlük Burcum",
        url: "/gunluk-burcum",
        description: "Günlük burç yorumunu gör",
      },
      {
        name: "Mesajlar",
        url: "/mesajlar",
        description: "Doğrudan mesajlar",
      },
    ],
  };
}
