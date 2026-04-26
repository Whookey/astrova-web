import { ImageResponse } from "next/og";
import {
  getLocalizedSignName,
  getZodiacProfile,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";

export const alt = "Astrova Horoscope Story Card";
export const size = {
  width: 1080,
  height: 1920,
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
  const profile = getZodiacProfile(safeSign);
  const quote = profile.traitSummary[safeLocale];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background:
            "radial-gradient(circle at 20% 10%, rgba(241, 201, 110, 0.22), transparent 40%), linear-gradient(165deg, #261245 0%, #120f25 45%, #090812 100%)",
          color: "#f6f0ff",
          padding: "94px 78px",
          fontFamily: "Arial",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div style={{ fontSize: 32, letterSpacing: 4, textTransform: "uppercase", color: "#f1c96e" }}>
            {safeLocale === "tr" ? "Günlük Burç Yorumu" : "Daily Horoscope"}
          </div>
          <div style={{ fontSize: 98, fontWeight: 700, lineHeight: 1 }}>{signName}</div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "26px",
            padding: "42px",
            borderRadius: "36px",
            border: "1px solid rgba(241, 201, 110, 0.35)",
            background: "rgba(16, 13, 36, 0.78)",
          }}
        >
          <div style={{ fontSize: 34, lineHeight: 1.45 }}>
            {quote}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: "#d3c2ff",
            fontSize: 28,
          }}
        >
          <div>astro-va.com</div>
          <div>{safeLocale === "tr" ? "Astrova" : "Astrova"}</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
