import { ImageResponse } from "next/og";
import { supportedLocales, type PublicLocale } from "@/lib/content/public-content";

export const alt = "Astrova";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "linear-gradient(145deg, #151737, #080913)",
          color: "white",
          padding: "64px",
          fontSize: 48,
        }}
      >
        <div style={{ fontSize: 28, color: "#ffdfa0" }}>
          {safeLocale === "tr" ? "Astrova Rehber" : "Astrova Guides"}
        </div>
        <div style={{ marginTop: 18, fontWeight: 700 }}>
          {safeLocale === "tr" ? "Burç yorumları ve astroloji içerikleri" : "Horoscopes and astrology content"}
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}

