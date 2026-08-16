import {
  instagramEnabled,
  publicSiteUrl,
  redditEnabled,
  socialWebhookEnabled,
  telegramEnabled,
  xEnabled,
} from "@/lib/config/env";
import { createRng, hashSeed, signNameTr } from "@/lib/content/astro-basics";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import {
  buildCompatibilityPost,
  buildInstagramPost,
  buildRedditPost,
  buildTelegramPost,
  buildXPost,
  pickDailyPair,
} from "./content";
import type { PlannedPost } from "./types";

// Builds one day's posting schedule.
//
// Volume is deliberately modest and spread across the day: three Instagram
// posts, four tweets, one Reddit post, three Telegram posts. That is a normal
// brand cadence — enough to compound, low enough that no platform's automation
// rules are strained, and every item links to a real page on the site.

const base = publicSiteUrl.replace(/\/$/, "");

// Istanbul is UTC+3 year-round, so a local hour maps to a fixed UTC hour.
const ISTANBUL_OFFSET = 3;

function slotAt(dateKey: string, localHour: number, localMinute = 0): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(
    Date.UTC(year, month - 1, day, localHour - ISTANBUL_OFFSET, localMinute),
  ).toISOString();
}

function cardUrl(sign: ZodiacSign, dateKey: string) {
  return `${base}/api/social/card/${sign}?date=${dateKey}`;
}

// Rotates which signs get the "hero" treatment each day so all 12 get covered
// evenly over time rather than always favouring the same ones.
function signsForDay(dateKey: string, count: number): ZodiacSign[] {
  const dayNumber = Math.floor(new Date(`${dateKey}T00:00:00Z`).getTime() / 86_400_000);
  const start = Math.abs(dayNumber * count) % zodiacSigns.length;
  return Array.from({ length: count }, (_, index) => zodiacSigns[(start + index) % zodiacSigns.length]);
}

export function planDay(dateKey: string): PlannedPost[] {
  const planned: PlannedPost[] = [];
  const rng = createRng(hashSeed(`plan:${dateKey}`));

  // --- Instagram: 3 story cards per day (morning, midday, evening) ----------
  if (instagramEnabled) {
    const igSigns = signsForDay(dateKey, 3);
    const igHours = [9, 14, 20];

    igSigns.forEach((sign, index) => {
      const { body } = buildInstagramPost(sign, dateKey);
      planned.push({
        platform: "instagram",
        kind: "daily_horoscope",
        zodiacSign: sign,
        dateKey,
        dedupeKey: `instagram:daily:${dateKey}:${sign}`,
        body,
        linkUrl: `${base}/horoscope/daily/${sign}`,
        mediaUrl: cardUrl(sign, dateKey),
        // Upgraded to "video" by the publisher when a Reels render succeeds.
        mediaKind: "image",
        scheduledAt: slotAt(dateKey, igHours[index]),
      });
    });
  }

  // --- X: 3 daily horoscopes + 1 compatibility post ------------------------
  if (xEnabled) {
    const xSigns = signsForDay(dateKey, 3);
    const xHours = [8, 13, 19];

    xSigns.forEach((sign, index) => {
      const { body, linkUrl } = buildXPost(sign, dateKey);
      planned.push({
        platform: "x",
        kind: "daily_horoscope",
        zodiacSign: sign,
        dateKey,
        dedupeKey: `x:daily:${dateKey}:${sign}`,
        body,
        linkUrl,
        scheduledAt: slotAt(dateKey, xHours[index], Math.floor(rng() * 20)),
      });
    });

    const [pairA, pairB] = pickDailyPair(dateKey);
    const compat = buildCompatibilityPost("x", pairA, pairB);
    planned.push({
      platform: "x",
      kind: "compatibility",
      zodiacSign: pairA,
      dateKey,
      dedupeKey: `x:compat:${dateKey}:${pairA}:${pairB}`,
      body: compat.body,
      linkUrl: compat.linkUrl,
      scheduledAt: slotAt(dateKey, 21, 30),
    });
  }

  // --- Telegram: 2 horoscopes + 1 compatibility ----------------------------
  if (telegramEnabled) {
    const tgSigns = signsForDay(dateKey, 2);

    tgSigns.forEach((sign, index) => {
      const { body, linkUrl } = buildTelegramPost(sign, dateKey);
      planned.push({
        platform: "telegram",
        kind: "daily_horoscope",
        zodiacSign: sign,
        dateKey,
        dedupeKey: `telegram:daily:${dateKey}:${sign}`,
        body,
        linkUrl,
        mediaUrl: cardUrl(sign, dateKey),
        mediaKind: "image",
        scheduledAt: slotAt(dateKey, index === 0 ? 10 : 18),
      });
    });

    const [pairA, pairB] = pickDailyPair(dateKey);
    const compat = buildCompatibilityPost("telegram", pairA, pairB);
    planned.push({
      platform: "telegram",
      kind: "compatibility",
      zodiacSign: pairA,
      dateKey,
      dedupeKey: `telegram:compat:${dateKey}:${pairA}:${pairB}`,
      body: compat.body,
      linkUrl: compat.linkUrl,
      scheduledAt: slotAt(dateKey, 22),
    });
  }

  // --- Reddit: exactly one long-form post per day --------------------------
  // Reddit is by far the most spam-sensitive of the four. One substantive
  // self-post a day, rotating across whatever subreddits are configured, is
  // the most that is defensible.
  if (redditEnabled) {
    const [sign] = signsForDay(dateKey, 1);
    const { title, body } = buildRedditPost(sign, dateKey);
    planned.push({
      platform: "reddit",
      kind: "daily_horoscope",
      zodiacSign: sign,
      dateKey,
      dedupeKey: `reddit:daily:${dateKey}:${sign}`,
      title,
      body,
      linkUrl: `${base}/horoscope/daily/${sign}`,
      scheduledAt: slotAt(dateKey, 11),
    });
  }

  // --- Generic webhook: mirror the Instagram set for any other platform -----
  if (socialWebhookEnabled) {
    const signs = signsForDay(dateKey, 3);
    signs.forEach((sign, index) => {
      const { body } = buildInstagramPost(sign, dateKey);
      planned.push({
        platform: "webhook",
        kind: "daily_horoscope",
        zodiacSign: sign,
        dateKey,
        dedupeKey: `webhook:daily:${dateKey}:${sign}`,
        title: `${signNameTr[sign]} burcu günlük yorum`,
        body,
        linkUrl: `${base}/horoscope/daily/${sign}`,
        mediaUrl: cardUrl(sign, dateKey),
        mediaKind: "image",
        scheduledAt: slotAt(dateKey, [9, 15, 21][index]),
      });
    });
  }

  return planned;
}
