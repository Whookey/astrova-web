import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import {
  createRng,
  hashSeed,
  pick,
  signNameTr,
  signSymbol,
} from "@/lib/content/astro-basics";
import {
  buildDailyHoroscope,
  formatDateKeyTr,
} from "@/lib/content/daily-horoscope-content";
import { getCompatibilityReport } from "@/lib/content/compatibility-content";
import { publicSiteUrl } from "@/lib/config/env";

// Turns the site's own horoscope content into platform-shaped copy.
//
// Every platform gets a different voice and length because the same text
// pasted everywhere reads like a bot and performs badly. All of it is derived
// from content that already exists on the site, and every post links back to
// the page it came from — the point of the whole system is to send that traffic
// somewhere useful.

const base = publicSiteUrl.replace(/\/$/, "");

// UTM tags so the traffic is attributable in analytics.
export function trackedUrl(path: string, source: string, campaign: string) {
  const url = new URL(path, `${base}/`);
  url.searchParams.set("utm_source", source);
  url.searchParams.set("utm_medium", "social");
  url.searchParams.set("utm_campaign", campaign);
  return url.toString();
}

const hashtagsBySign: Record<ZodiacSign, string[]> = {
  aries: ["#koç", "#koçburcu"],
  taurus: ["#boğa", "#boğaburcu"],
  gemini: ["#ikizler", "#ikizlerburcu"],
  cancer: ["#yengeç", "#yengeçburcu"],
  leo: ["#aslan", "#aslanburcu"],
  virgo: ["#başak", "#başakburcu"],
  libra: ["#terazi", "#teraziburcu"],
  scorpio: ["#akrep", "#akrepburcu"],
  sagittarius: ["#yay", "#yayburcu"],
  capricorn: ["#oğlak", "#oğlakburcu"],
  aquarius: ["#kova", "#kovaburcu"],
  pisces: ["#balık", "#balıkburcu"],
};

const commonHashtags = ["#astroloji", "#burçlar", "#günlükburç", "#burçyorumu"];

function firstSentences(text: string, count: number) {
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.slice(0, count).join(" ");
}

function clamp(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

// ---------------------------------------------------------------------------
// X / Twitter — short, one hook line, link, 2-3 hashtags. 280 char budget.
// ---------------------------------------------------------------------------
export function buildXPost(sign: ZodiacSign, dateKey: string) {
  const daily = buildDailyHoroscope(sign, dateKey);
  const rng = createRng(hashSeed(`x:${sign}:${dateKey}`));
  const name = signNameTr[sign];
  const link = trackedUrl(`/horoscope/daily/${sign}`, "twitter", "daily-horoscope");

  const openers = [
    `${signSymbol[sign]} ${name} burcu, bugün:`,
    `${signSymbol[sign]} ${name} için günün notu:`,
    `${signSymbol[sign]} ${name}, bugüne dair:`,
  ];

  const tags = [hashtagsBySign[sign][0], "#astroloji"].join(" ");
  const opener = pick(openers, rng);

  // Reserve room for the link (t.co normalises every URL to 23 chars) plus
  // newlines and hashtags, then fit the hook into whatever remains.
  const reserved = 23 + tags.length + 6;
  const hook = clamp(firstSentences(daily.summary, 1), 280 - opener.length - reserved);

  return {
    body: `${opener}\n${hook}\n\n${tags}`,
    linkUrl: link,
  };
}

// ---------------------------------------------------------------------------
// Instagram — caption-led, emoji-friendly, hashtag block at the end.
// ---------------------------------------------------------------------------
export function buildInstagramPost(sign: ZodiacSign, dateKey: string) {
  const daily = buildDailyHoroscope(sign, dateKey);
  const name = signNameTr[sign];
  const link = trackedUrl(`/horoscope/daily/${sign}`, "instagram", "daily-horoscope");

  const tags = [...hashtagsBySign[sign], ...commonHashtags, "#astrova"].join(" ");

  const body = [
    `${signSymbol[sign]} ${name.toUpperCase()} — ${formatDateKeyTr(dateKey)}`,
    "",
    firstSentences(daily.summary, 2),
    "",
    `💛 Aşk: ${clamp(firstSentences(daily.sections[1].body, 1), 140)}`,
    `💼 Kariyer: ${clamp(firstSentences(daily.sections[2].body, 1), 140)}`,
    "",
    `🔢 Şanslı sayı: ${daily.luckyNumber}  ·  🎨 ${daily.luckyColor}  ·  ⏰ ${daily.luckyTime}`,
    "",
    "Günün tamamı profildeki linkte 👉 astro-va.com",
    "",
    tags,
  ].join("\n");

  return { body: clamp(body, 2100), linkUrl: link };
}

// ---------------------------------------------------------------------------
// Reddit — long-form, genuinely readable on its own, link at the end as a
// source rather than as the point of the post. Bare link-drops get removed.
// ---------------------------------------------------------------------------
export function buildRedditPost(sign: ZodiacSign, dateKey: string) {
  const daily = buildDailyHoroscope(sign, dateKey);
  const name = signNameTr[sign];
  const link = trackedUrl(`/horoscope/daily/${sign}`, "reddit", "daily-horoscope");

  const title = `${name} burcu — ${formatDateKeyTr(dateKey)} günlük yorum`;

  const body = [
    daily.summary,
    "",
    `**${daily.sections[1].heading}**`,
    daily.sections[1].body,
    "",
    `**${daily.sections[2].heading}**`,
    daily.sections[2].body,
    "",
    `**${daily.sections[3].heading}**`,
    daily.sections[3].body,
    "",
    `**Günün tavsiyesi:** ${daily.advice}`,
    "",
    `Şanslı sayı ${daily.luckyNumber} · Renk: ${daily.luckyColor} · Verimli saat: ${daily.luckyTime} · Uyumlu burç: ${signNameTr[daily.compatibleSign]}`,
    "",
    "---",
    "",
    `Diğer başlıklar ve 12 burcun tamamı: [${name} burcu günlük yorum](${link})`,
    "",
    "*Bu içerik bilgilendirme ve eğlence amaçlıdır.*",
  ].join("\n");

  return { title, body, linkUrl: link };
}

// ---------------------------------------------------------------------------
// Telegram — HTML formatted, short, link preview does the visual work.
// ---------------------------------------------------------------------------
export function buildTelegramPost(sign: ZodiacSign, dateKey: string) {
  const daily = buildDailyHoroscope(sign, dateKey);
  const name = signNameTr[sign];
  const link = trackedUrl(`/horoscope/daily/${sign}`, "telegram", "daily-horoscope");

  const body = [
    `<b>${signSymbol[sign]} ${name} — ${formatDateKeyTr(dateKey)}</b>`,
    "",
    firstSentences(daily.summary, 2),
    "",
    `🔢 <b>${daily.luckyNumber}</b> · 🎨 ${daily.luckyColor} · ⏰ ${daily.luckyTime}`,
    "",
    `<a href="${link}">Günün tamamını oku →</a>`,
  ].join("\n");

  return { body, linkUrl: link };
}

// ---------------------------------------------------------------------------
// Compatibility posts — these target the highest-intent searches ("koç terazi
// uyumu"), so one goes out daily on a rotating pair.
// ---------------------------------------------------------------------------
export function pickDailyPair(dateKey: string): [ZodiacSign, ZodiacSign] {
  const rng = createRng(hashSeed(`pair:${dateKey}`));
  const a = pick(zodiacSigns, rng);
  const rest = zodiacSigns.filter((item) => item !== a);
  const b = pick(rest, rng);
  return [a, b];
}

export function buildCompatibilityPost(
  platform: "x" | "instagram" | "telegram",
  a: ZodiacSign,
  b: ZodiacSign,
) {
  const report = getCompatibilityReport(a, b);
  const nameA = signNameTr[a];
  const nameB = signNameTr[b];
  const link = trackedUrl(`/compatibility/${a}/${b}`, platform, "compatibility");

  if (platform === "x") {
    const tags = `${hashtagsBySign[a][0]} ${hashtagsBySign[b][0]}`;
    const hook = clamp(firstSentences(report.summary, 1), 280 - 60 - 23 - tags.length);
    return {
      body: `${nameA} + ${nameB} = %${report.score}\n${hook}\n\n${tags}`,
      linkUrl: link,
    };
  }

  if (platform === "telegram") {
    return {
      body: [
        `<b>${signSymbol[a]} ${nameA} + ${signSymbol[b]} ${nameB} — %${report.score}</b>`,
        "",
        firstSentences(report.summary, 2),
        "",
        `<a href="${link}">Detaylı uyum analizi →</a>`,
      ].join("\n"),
      linkUrl: link,
    };
  }

  const tags = [
    ...hashtagsBySign[a],
    ...hashtagsBySign[b],
    "#burçuyumu",
    "#astroloji",
    "#astrova",
  ].join(" ");

  return {
    body: clamp(
      [
        `${signSymbol[a]} ${nameA} + ${signSymbol[b]} ${nameB}`,
        `Uyum: %${report.score} — ${report.verdict}`,
        "",
        firstSentences(report.summary, 2),
        "",
        `✅ Güçlü yön: ${report.strengths[0]}`,
        `⚠️ Dikkat: ${report.frictions[0]}`,
        "",
        "144 burç eşleşmesinin tamamı profildeki linkte 👉 astro-va.com",
        "",
        tags,
      ].join("\n"),
      2100,
    ),
    linkUrl: link,
  };
}

export { hashtagsBySign, commonHashtags };
