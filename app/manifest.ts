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
    // Iki boyut, iki dosya. Onceden ikisi de ayni 1254x1254 goruntuyu
    // gosteriyordu: tarayici 192 piksellik yuvaya 1,7 MB'lik bir dosya
    // indiriyordu ve beyan edilen boyut gercek boyut degildi.
    icons: [
      {
        src: "/astrova-logo-192.png",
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
    categories: ["lifestyle", "entertainment"],
    lang: "tr",
    shortcuts: [
      {
        name: "Doğum Haritası",
        url: "/dogum-haritasi",
        description: "Haritanı ücretsiz hesapla",
      },
      {
        name: "Günlük Yorum",
        url: "/horoscope",
        description: "Burcunun günlük yorumunu gör",
      },
      {
        name: "Burç Uyumu",
        url: "/compatibility",
        description: "İki burcun uyumuna bak",
      },
    ],
  };
}
