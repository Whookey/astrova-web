import type { Metadata, Viewport } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import { SiteShell } from "@/components/layout/site-shell";
import { publicSiteUrl } from "@/lib/config/env";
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
  description:
    "Burcunu seç, profilini oluştur, Astrova topluluğunda paylaşım yap ve yıldız seviyeni göster.",
  applicationName: "Astrova",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Astrova | Burç Temalı Sosyal Topluluk",
    description:
      "Burcunu seç, profilini oluştur, Astrova topluluğunda paylaşım yap ve yıldız seviyeni göster.",
    url: publicSiteUrl,
    siteName: "Astrova",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Astrova | Burç Temalı Sosyal Topluluk",
    description:
      "Burcunu seç, profilini oluştur, Astrova topluluğunda paylaşım yap ve yıldız seviyeni göster.",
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
    <html
      lang="tr"
      className={`${headingFont.variable} ${bodyFont.variable}`}
      suppressHydrationWarning
    >
      <body>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
