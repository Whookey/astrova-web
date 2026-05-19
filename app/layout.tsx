import type { Metadata, Viewport } from "next";
import Script from "next/script";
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
  title: {
    default: "Astrova | Burç Temalı Sosyal Topluluk",
    template: "%s | Astrova",
  },
  description: "Burcunu seç, profilini oluştur, Astrova topluluğunda paylaşım yap ve yıldız seviyeni yükselt.",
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
  },
  openGraph: {
    title: "Astrova | Burç Temalı Sosyal Topluluk",
    description: "Burcunu seç, profilini oluştur, Astrova topluluğunda paylaşım yap ve yıldız seviyeni yükselt.",
    url: publicSiteUrl,
    siteName: "Astrova",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Astrova | Burç Temalı Sosyal Topluluk",
    description: "Burcunu seç, profilini oluştur, Astrova topluluğunda paylaşım yap ve yıldız seviyeni yükselt.",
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
      <head>
        {publicAdsenseClientId ? (
          <Script
            id="adsbygoogle-init"
            async
            strategy="beforeInteractive"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publicAdsenseClientId}`}
            crossOrigin="anonymous"
          />
        ) : null}
      </head>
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
