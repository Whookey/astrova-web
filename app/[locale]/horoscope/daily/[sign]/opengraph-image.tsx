import { ImageResponse } from "next/og";
import {
  getLocalizedSignName,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";

export const alt = "Astrova Daily Horoscope";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; sign: string }>;
}) {
  const { locale, sign } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const signName = getLocalizedSignName(safeSign, safeLocale);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "linear-gradient(145deg, #2d1b57, #0b0a18)",
          color: "white",
          padding: "64px",
          fontSize: 52,
        }}
      >
        <div style={{ fontSize: 26, color: "#ffdfa0" }}>
          {safeLocale === "tr" ? "Günlük Burç Yorumu" : "Daily Horoscope"}
        </div>
        <div style={{ marginTop: 18, fontWeight: 700 }}>{signName}</div>
      </div>
    ),
    { ...size },
  );
}

