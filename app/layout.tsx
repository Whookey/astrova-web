import type { Metadata, Viewport } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import Script from "next/script";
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
      <body>
        <AppProviders>
        {publicGaMeasurementId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${publicGaMeasurementId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${publicGaMeasurementId}');`}
            </Script>
          </>
        ) : null}
        {publicClarityProjectId ? (
          <Script id="clarity-init" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${publicClarityProjectId}");`}
          </Script>
        ) : null}
        {sentryDsn ? (
          <Script id="sentry-public-dsn" strategy="afterInteractive">
            {`window.__ASTROVA_SENTRY_DSN__='${sentryDsn}';`}
          </Script>
        ) : null}
        {publicEnableAds && publicAdsenseClientId ? (
          <Script
            id="adsense-loader"
            strategy="afterInteractive"
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publicAdsenseClientId}`}
            crossOrigin="anonymous"
          />
        ) : null}
        {children}
        </AppProviders>
      </body>
    </html>
  );
}
