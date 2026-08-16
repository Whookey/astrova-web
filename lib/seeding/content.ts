import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import {
  createRng,
  elementTr,
  hashSeed,
  modalityTr,
  pick,
  signElement,
  signModality,
  signNameTr,
  signRuler,
} from "@/lib/content/astro-basics";
import { buildDailyHoroscope } from "@/lib/content/daily-horoscope-content";
import {
  getCompatibilityReport,
  getRankedPartners,
} from "@/lib/content/compatibility-content";
import { seedPersonas, type SeedPersona } from "./personas";

// Copy for the seeded feed posts.
//
// Everything is derived from the same deterministic engines the public pages
// use, seeded on (dateKey, slot). Same day in, same posts out — which is what
// makes the generator safe to re-run, and keeps the seeded feed consistent with
// what /horoscope and /compatibility say on that date.

export type SeedPost = {
  dedupeKey: string;
  username: string;
  body: string;
  roomSign: ZodiacSign | null;
  // Slot index within the day, used to spread posts across the timeline.
  slot: number;
};

export type SeedComment = {
  dedupeKey: string;
  username: string;
  // Which post this replies to, by that post's dedupe key.
  parentDedupeKey: string;
  body: string;
};

const MIN_POSTS = 4;
const MAX_POSTS = 6;

function signsForDate(dateKey: string, count: number): ZodiacSign[] {
  const rng = createRng(hashSeed(`seed-signs-${dateKey}`));
  const pool = [...zodiacSigns];
  // Seeded Fisher-Yates: a comparator-based shuffle with a random comparator is
  // inconsistent and produces biased, engine-dependent order.
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function dailyPost(sign: ZodiacSign, dateKey: string, slot: number): SeedPost {
  const daily = buildDailyHoroscope(sign, dateKey);
  const name = signNameTr[sign];
  const firstSentence = daily.summary.split(/(?<=[.!?])\s+/)[0] ?? daily.summary;

  const body = [
    `${name} — bugün`,
    "",
    firstSentence,
    "",
    `Tavsiye: ${daily.advice}`,
    `Şanslı sayı ${daily.luckyNumber} · ${daily.luckyColor} · ${daily.luckyTime}`,
  ].join("\n");

  return {
    dedupeKey: `${dateKey}:daily:${sign}`,
    username: "astrova_gunluk",
    body: body.slice(0, 500),
    roomSign: sign,
    slot,
  };
}

function compatibilityPost(sign: ZodiacSign, dateKey: string, slot: number): SeedPost {
  const partner = getRankedPartners(sign).find((item) => item.sign !== sign);
  const other = partner?.sign ?? "libra";
  const report = getCompatibilityReport(sign, other);
  const a = signNameTr[sign];
  const b = signNameTr[other];

  const body = [
    `${a} ve ${b}: %${report.score}`,
    "",
    report.summary.split(/(?<=[.!?])\s+/).slice(0, 2).join(" "),
    "",
    `Güçlü yön: ${report.strengths[0] ?? "Birbirini tamamlayan ritim."}`,
    `Dikkat: ${report.frictions[0] ?? "Beklentileri konuşmadan varsaymamak."}`,
  ].join("\n");

  return {
    dedupeKey: `${dateKey}:compat:${sign}-${other}`,
    username: "astrova_uyum",
    body: body.slice(0, 500),
    roomSign: null,
    slot,
  };
}

function guidePost(sign: ZodiacSign, dateKey: string, slot: number): SeedPost {
  const name = signNameTr[sign];
  const element = elementTr[signElement[sign]];
  const modality = modalityTr[signModality[sign]];
  const ruler = signRuler[sign];
  const rng = createRng(hashSeed(`seed-guide-${dateKey}-${sign}`));

  const angles = [
    `${name} burcunu anlamak için önce ${element.toLowerCase()} elementine bakmak gerekir. Bu element, kişinin ilk tepkisinin nereden geldiğini söyler.`,
    `${name}, ${modality.toLowerCase()} bir burçtur. Bu, değişimle kurduğu ilişkiyi belirler: başlatmak mı, sürdürmek mi, uyum sağlamak mı.`,
    `${name} burcunun yöneticisi ${ruler}. Yönetici gezegen, burcun neyi kolay, neyi zor bulduğunu açıklar.`,
  ];

  const body = [
    `${name} hakkında kısa not`,
    "",
    pick(angles, rng),
    "",
    `Element: ${element} · Modalite: ${modality} · Yönetici: ${ruler}`,
  ].join("\n");

  return {
    dedupeKey: `${dateKey}:guide:${sign}`,
    username: "astrova_rehber",
    body: body.slice(0, 500),
    roomSign: sign,
    slot,
  };
}

function memberPost(persona: SeedPersona, dateKey: string, slot: number): SeedPost {
  const daily = buildDailyHoroscope(persona.zodiacSign, dateKey);
  const name = signNameTr[persona.zodiacSign];
  const rng = createRng(hashSeed(`seed-member-${dateKey}-${persona.username}`));

  const openers = [
    `${name} olarak bugün ${daily.mood.toLowerCase()} bir gündeyim. Sizde nasıl gidiyor?`,
    `Bugünkü ${name} yorumu fena tutmadı açıkçası. Aynı burçtan kimse var mı?`,
    `${daily.mood} bir gün. ${name} burcunun bugünkü tavsiyesi bana denk geldi.`,
    `Sabahtan beri ${daily.mood.toLowerCase()} bir hâldeyim, ${name} etkisi mi bilmiyorum.`,
  ];

  return {
    dedupeKey: `${dateKey}:member:${persona.username}`,
    username: persona.username,
    body: pick(openers, rng).slice(0, 500),
    roomSign: persona.zodiacSign,
    slot,
  };
}

// Builds the day's plan: 4-6 posts, weighted towards the editorial accounts,
// with one or two member posts to open a conversation.
export function planSeedPosts(dateKey: string): {
  posts: SeedPost[];
  comments: SeedComment[];
} {
  const rng = createRng(hashSeed(`seed-plan-${dateKey}`));
  const total = MIN_POSTS + Math.floor(rng() * (MAX_POSTS - MIN_POSTS + 1));

  const signs = signsForDate(dateKey, 4);
  const posts: SeedPost[] = [];

  // Editorial backbone: one daily reading, one compatibility take, one guide.
  posts.push(dailyPost(signs[0], dateKey, 0));
  posts.push(compatibilityPost(signs[1], dateKey, 1));
  posts.push(guidePost(signs[2], dateKey, 2));

  // A second daily reading on the longer days.
  if (total >= 5) posts.push(dailyPost(signs[3], dateKey, 3));

  // One or two member voices, rotating through the persona list by day so the
  // same account does not post every single day.
  const members = seedPersonas.filter((p) => !p.isOfficial);
  const dayNumber = Math.floor(new Date(`${dateKey}T00:00:00Z`).getTime() / 86_400_000);
  const memberCount = total >= 6 ? 2 : 1;
  for (let i = 0; i < memberCount; i += 1) {
    const persona = members[(dayNumber + i) % members.length];
    posts.push(memberPost(persona, dateKey, 4 + i));
  }

  // A single reply, so threads are not permanently empty. Replies come from a
  // member account onto that day's first editorial post.
  const replier = members[(dayNumber + memberCount) % members.length];
  const replyRng = createRng(hashSeed(`seed-reply-${dateKey}`));
  const replies = [
    "Bugün için birebir doğru, sabah tam böyleydi.",
    "Bende de aynısı oldu bugün.",
    "Bu yorumu okuduğuma iyi ettim, akşam için not aldım.",
    "Kısmen katılıyorum, sabahı öyle geçti ama öğleden sonra tersine döndü.",
  ];

  const comments: SeedComment[] = [
    {
      dedupeKey: `${dateKey}:reply:${replier.username}`,
      username: replier.username,
      parentDedupeKey: posts[0].dedupeKey,
      body: pick(replies, replyRng),
    },
  ];

  return { posts: posts.slice(0, total), comments };
}
