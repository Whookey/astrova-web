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
  /**
   * Keeps the page out of search results. For pages that exist only as a step
   * in a flow — an order outcome, a receipt — where an indexed copy would rank
   * for nothing and leak the flow's shape into search.
   */
  noindex?: boolean;
}): Metadata {
  // Varsayilan paylasim gorseli.
  //
  // Bu adres dogruydu ama dosyasi yoktu: app/opengraph-image.tsx eklenene
  // kadar sitedeki HER sayfanin og:image ve twitter:image etiketi 404'e
  // isaret ediyordu, yani WhatsApp/Instagram/X'te paylasilan her baglanti
  // gorselsiz bir kart olarak aciliyordu.
  //
  // Adresin saglama eki almamasi bir tesaduf degil, parametresiz olmasinin
  // sonucu: Next yalnizca dinamik (params alan) gorsel rotalarina
  // `-<hash>` ekliyor. Bu yuzden kok gorsele elle isaret etmek guvenli,
  // burc basina uretilen bir gorsele degil.
  //
  // Not: metadata icinde openGraph tanimlandiginda Next dosya tabanli gorseli
  // KENDILIGINDEN eklemiyor -- bu yuzden adres burada aciktan yaziliyor.
  const imagePath = args.imagePath ?? "/opengraph-image";
  const ogType = args.ogType ?? "article";

  // Kok duzendeki sablon her basliga " | Astrova" ekliyor. Bu, basligi markayla
  // baslamayan sayfalar icin dogru ("Dogum Haritasi Hesaplama | Astrova") ama
  // marka adiyla acilan basliklarda ikinci kez yaziyordu:
  //
  //   <title>Astrova — Dogduğun anin haritasini kesfet | Astrova</title>
  //
  // Arama sonucunda gorunen sey buydu ve baslikta kalan yeri de yiyordu.
  // Basligi zaten "Astrova" tasiyan sayfa sablonun disinda tutuluyor.
  const title = /astrova/i.test(args.title)
    ? { absolute: args.title }
    : args.title;

  return {
    title,
    description: args.description,
    alternates: {
      canonical: args.pathname,
    },
    ...(args.noindex ? { robots: { index: false, follow: true } } : {}),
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
