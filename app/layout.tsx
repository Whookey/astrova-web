import type { Metadata, Viewport } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import { AnalyticsLoader } from "@/components/ui/analytics-loader";
import { AppProviders } from "@/components/ui/app-providers";
import {
  publicBingSiteVerification,
  publicClarityProjectId,
  publicEnableAds,
  publicAdsenseClientId,
  publicGaMeasurementId,
  publicGoogleSiteVerification,
  publicSiteUrl,
  sentryDsn,
} from "@/lib/config/env";
import "./globals.css";

const headingFont = Space_Grotesk({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

const bodyFont = Manrope({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  metadataBase: new URL(publicSiteUrl),
  // Uyelik ve topluluk mimarisi kaldirildi; bu iki satir o urunu anlatmaya
  // devam ediyordu. Kendi basligini kurmayan her sayfanin arama sonucunda ve
  // paylasim onizlemesinde gorunen metin bu -- var olmayan bir ozelligi
  // vadetmesi, tiklayan kisiyi baska bir siteye gelmis gibi karsiliyordu.
  title: {
    default: "Astrova | Doğum Haritası ve Burç Yorumları",
    template: "%s | Astrova",
  },
  description:
    "Doğum haritanı ücretsiz çıkar: gezegenlerinin burçları, yükselenin ve evlerin. Günlük burç yorumları ve burç uyumu da ücretsiz.",
  applicationName: "Astrova",
  icons: {
    icon: [
      { url: "/icon.png?v=2", type: "image/png" },
      { url: "/astrova-logo.png?v=2", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png?v=2", type: "image/png" }],
    shortcut: ["/icon.png?v=2"],
  },
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": [{ url: "/feed.xml", title: "Astrova — Günlük Burç Yorumları" }],
    },
  },
  // Instagram, WhatsApp ve mesajlasma uygulamalarinda baglanti paylasildiginda
  // gorunen kart. Trafigin buyuk kismi oradan geliyor: onizlemenin urunun
  // kendisini soylemesi, sayfanin ilk ekrani kadar onemli.
  openGraph: {
    title: "Astrova | Doğum Haritası ve Burç Yorumları",
    description:
      "Doğum tarihini, saatini ve şehrini gir; doğum haritanı ücretsiz çıkar.",
    url: publicSiteUrl,
    siteName: "Astrova",
    type: "website",
    // Kart "summary_large_image" diyor; gorsel vermezse paylasim onizlemesi
    // buyuk ve bos bir kutu olarak aciliyordu. Adres app/opengraph-image.tsx
    // tarafindan uretiliyor.
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Astrova | Doğum Haritası ve Burç Yorumları",
    description:
      "Doğum tarihini, saatini ve şehrini gir; doğum haritanı ücretsiz çıkar.",
    images: ["/opengraph-image"],
  },
  verification: {
    google: publicGoogleSiteVerification || undefined,
    other: publicBingSiteVerification
      ? {
          "msvalidate.01": publicBingSiteVerification,
        }
      : undefined,
  },
};

export const viewport: Viewport = {
  themeColor: "#070816",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={`${headingFont.variable} ${bodyFont.variable}`} suppressHydrationWarning>
      <body>
        <AppProviders>
          <AnalyticsLoader
            gaId={publicGaMeasurementId}
            clarityId={publicClarityProjectId}
            sentryDsn={sentryDsn}
            adsenseId={publicAdsenseClientId}
            enableAds={publicEnableAds}
          />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
