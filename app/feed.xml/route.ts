import { publicSiteUrl } from "@/lib/config/env";
import {
  buildDailyHoroscope,
  formatDateKeyTr,
} from "@/lib/content/daily-horoscope-content";
import { signNameTr } from "@/lib/content/astro-basics";
import { zodiacSigns } from "@/lib/domain/astrova";
import { getDateKey } from "@/lib/time/date-key";

// RSS feed of today's twelve horoscopes.
//
// Aggregators, Telegram/Discord feed bots and news readers all consume this,
// and it gives crawlers a single dated document that changes every day — a
// strong, cheap freshness signal for a site whose main content is daily.

export const revalidate = 3600;

const base = publicSiteUrl.replace(/\/$/, "");

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const dateKey = getDateKey();
  const buildDate = new Date().toUTCString();

  const items = zodiacSigns
    .map((sign) => {
      const daily = buildDailyHoroscope(sign, dateKey);
      const name = signNameTr[sign];
      const url = `${base}/horoscope/daily/${sign}`;

      return `    <item>
      <title>${escapeXml(`${name} Burcu Günlük Yorum — ${formatDateKeyTr(dateKey)}`)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="false">${escapeXml(`${url}#${dateKey}`)}</guid>
      <pubDate>${buildDate}</pubDate>
      <category>${escapeXml(name)}</category>
      <description>${escapeXml(daily.summary)}</description>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Astrova — Günlük Burç Yorumları</title>
    <link>${escapeXml(base)}</link>
    <description>12 burcun günlük yorumu, burç uyumu ve astroloji rehberleri.</description>
    <language>tr</language>
    <lastBuildDate>${buildDate}</lastBuildDate>
    <atom:link href="${escapeXml(`${base}/feed.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=3600",
    },
  });
}
