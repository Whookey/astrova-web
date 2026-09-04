import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const remotePatterns = [];
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).host : "";

if (supabaseUrl) {
  const { protocol, hostname, port } = new URL(supabaseUrl);

  remotePatterns.push({
    protocol: protocol.replace(":", "") as "http" | "https",
    hostname,
    port: port || undefined,
    pathname: "/storage/v1/object/**",
  });
}

// Pragmatic CSP. Scripts allow `unsafe-inline` because the analytics loader
// injects inline GA/Clarity bootstrap scripts at runtime (see
// components/ui/analytics-loader.tsx). To tighten to strict-nonce CSP, refactor
// that loader to read `nonce` from headers() and stop using `script.text = ...`.
const cspDirectives = [
  "default-src 'self'",
  // Scripts: self + analytics CDNs. unsafe-inline for analytics loader.
  // unsafe-eval is required for Next.js dev (React debug overlay).
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms https://*.clarity.ms https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `img-src 'self' data: blob: https: ${supabaseHost ? `https://${supabaseHost}` : ""}`.trim(),
  // Supabase Realtime uses websockets over wss://; REST is https://
  `connect-src 'self' ${supabaseHost ? `https://${supabaseHost} wss://${supabaseHost}` : ""} https://www.google-analytics.com https://*.clarity.ms https://pagead2.googlesyndication.com https://*.adtrafficquality.google`.trim(),
  // No third-party iframes embed Astrova
  "frame-ancestors 'none'",
  // Adsense / Google iframes inside our pages need allowance
  "frame-src 'self' https://googleads.g.doubleclick.net https://*.googlesyndication.com",
  "object-src 'none'",
  "base-uri 'self'",
  // Ödeme API'si açıldığında checkout, imzalı alanları Shopier'e POST eden
  // gerçek bir form. 'self' tek başına o gönderimi tarayıcıda engelliyor ve
  // hata konsolda kalıyor: alıcı düğmeye basıyor, hiçbir şey olmuyor.
  // Düz ürün linki bundan etkilenmediği için sorun ancak API anahtarı
  // girildiği gün ortaya çıkardı.
  // iyzilink burada yok ve olmamalı: o yol form göndermiyor, sekmenin
  // adresini değiştiriyor — form-action hiç devreye girmiyor. Kullanılmayan
  // bir izin eklemek, politikanın neyi gerçekten koruduğunu okunmaz yapar.
  "form-action 'self' https://www.shopier.com https://shopier.com",
  "upgrade-insecure-requests",
].join("; ");

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: process.cwd(),
  },
  // pdfkit reads its font files from disk at request time, so they have to be
  // traced into the serverless bundle. Nothing imports them, which means the
  // tracer cannot find them on its own — without this the report PDF fails in
  // production while working perfectly in local dev.
  outputFileTracingIncludes: {
    "/api/natal/fulfil": ["./assets/fonts/**"],
    "/api/admin/orders": ["./assets/fonts/**"],
  },
  // pdfkit ships with prebuilt binary-ish data files and expects to be required
  // at runtime rather than bundled.
  serverExternalPackages: ["pdfkit"],
  images: {
    remotePatterns,
    // Serve modern formats — browsers that support WebP/AVIF get 40-70% smaller files
    formats: ["image/avif", "image/webp"],
    // Common device widths — avoids generating too many intermediate sizes
    deviceSizes: [390, 640, 828, 1080, 1280, 1440, 1920],
    imageSizes: [64, 128, 256, 384],
    // Aggressive cache — images are content-addressed by URL
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
  },
  async headers() {
    const securityHeaders = [
      { key: "Content-Security-Policy", value: cspDirectives },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: [
          "accelerometer=()",
          "autoplay=()",
          "camera=()",
          "geolocation=()",
          "gyroscope=()",
          "magnetometer=()",
          "microphone=()",
          "payment=()",
          "usb=()",
          "interest-cohort=()",
        ].join(", "),
      },
      // HSTS only in production — sending it in dev pollutes localhost
      ...(isProd
        ? [
            {
              key: "Strict-Transport-Security",
              value: "max-age=63072000; includeSubDomains; preload",
            },
          ]
        : []),
    ];

    return [
      {
        // Default: every route gets the security headers
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Static assets: cache aggressively
        source: "/_next/static/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // API routes: no-store by default (individual routes can override)
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/tr", destination: "/", permanent: true },
      { source: "/en", destination: "/", permanent: true },
      { source: "/tr/:path*", destination: "/:path*", permanent: true },
      { source: "/en/:path*", destination: "/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
