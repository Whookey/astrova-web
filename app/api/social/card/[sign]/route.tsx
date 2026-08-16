import { ImageResponse } from "next/og";
import {
  isZodiacSign,
  signDateRangeTr,
  signNameTr,
  signSymbol,
} from "@/lib/content/astro-basics";
import {
  buildDailyHoroscope,
  formatDateKeyTr,
} from "@/lib/content/daily-horoscope-content";
import { getDateKey } from "@/lib/time/date-key";

// 1080×1920 story card for Instagram / Reels / Telegram.
//
// Rendered with next/og (Satori) so there is no image pipeline to install and
// no binary dependency in the deploy. Instagram's Graph API fetches this URL
// directly, so it has to be public, stable and cacheable — hence the plain
// route handler rather than anything behind auth.

export const runtime = "nodejs";

function firstSentences(text: string, count: number) {
  return text.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, count).join(" ");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ sign: string }> },
) {
  const { sign } = await context.params;
  if (!isZodiacSign(sign)) {
    return new Response("not found", { status: 404 });
  }

  const url = new URL(request.url);
  const requestedDate = url.searchParams.get("date");
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate ?? "")
    ? (requestedDate as string)
    : getDateKey();

  const daily = buildDailyHoroscope(sign, dateKey);
  const name = signNameTr[sign];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(160deg, #2a1a5e 0%, #12102c 45%, #070714 100%)",
          color: "#f5f2ff",
          padding: "110px 84px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 18,
              fontSize: 34,
              letterSpacing: 6,
              color: "#f1c96e",
              textTransform: "uppercase",
            }}
          >
            Astrova
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "#aea8c8", marginTop: 14 }}>
            {formatDateKeyTr(dateKey)}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            // Take the slack between header and footer and centre the sign
            // block in it, instead of leaving one large gap under the summary.
            flex: 1,
            justifyContent: "center",
            paddingBottom: 40,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 190,
              height: 190,
              borderRadius: 60,
              background: "rgba(132, 101, 255, 0.22)",
              fontSize: 110,
            }}
          >
            {signSymbol[sign]}
          </div>

          <div style={{ display: "flex", fontSize: 104, fontWeight: 700, marginTop: 40 }}>
            {name}
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#aea8c8", marginTop: 8 }}>
            {signDateRangeTr[sign]}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 44,
              lineHeight: 1.45,
              color: "#e6e1ff",
              marginTop: 48,
              maxWidth: 900,
            }}
          >
            {firstSentences(daily.summary, 2)}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", gap: 20 }}>
            {[
              { label: "Şanslı sayı", value: String(daily.luckyNumber) },
              { label: "Renk", value: daily.luckyColor },
              { label: "Saat", value: daily.luckyTime },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  padding: "22px 28px",
                  borderRadius: 28,
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(206,196,255,0.18)",
                }}
              >
                <div style={{ display: "flex", fontSize: 24, color: "#aea8c8" }}>
                  {item.label}
                </div>
                <div style={{ display: "flex", fontSize: 36, marginTop: 6 }}>{item.value}</div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", fontSize: 34, color: "#f1c96e" }}>
            astro-va.com
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      headers: {
        // Content is stable for a given (sign, date), so let CDNs hold it.
        "Cache-Control": "public, max-age=3600, s-maxage=86400, immutable",
      },
    },
  );
}
