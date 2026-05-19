import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatZodiacSign } from "@/lib/format/astrova";
import type { ZodiacSign } from "@/lib/domain/astrova";
import { enforceRateLimit, rateLimitedResponse } from "@/lib/security/rate-limit";

// ---------------------------------------------------------------------------
// Turkish character normalization
// Strips diacritics so "oglak" matches "Oğlak", "boga" matches "Boğa", etc.
// ---------------------------------------------------------------------------
function normalizeTR(str: string): string {
  return str
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/İ/g, "i")
    .replace(/ç/g, "c")
    .replace(/ö/g, "o");
}

const ZODIAC_SIGNS: ZodiacSign[] = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
];

type ProfileResult = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  zodiac_sign: string;
  bio: string | null;
  xp_total: number;
};

type RoomResult = {
  sign: string;
  name: string;
  description: string;
  post_count: number | null;
};

const ROOM_DESCRIPTIONS: Record<ZodiacSign, string> = {
  aries: "Cesur Koç enerjisinin paylaşımları.",
  taurus: "Huzur, güven ve keyifli sohbetler.",
  gemini: "Merak ve hızlı fikir akışı.",
  cancer: "Duygular, sezgiler ve yakın bağlar.",
  leo: "Görünürlük, özgüven ve yaratıcılık.",
  virgo: "Düzenli ve faydalı paylaşımlar.",
  libra: "Uyum, ilişkiler ve estetik.",
  scorpio: "Derinlik, dönüşüm ve güçlü sezgiler.",
  sagittarius: "Keşif, macera ve büyük resim.",
  capricorn: "Hedefler, sabır ve kalıcı ilerleme.",
  aquarius: "Özgün fikirler ve topluluk vizyonu.",
  pisces: "Sezgi, ilham ve duygusal akış.",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const tab = (searchParams.get("tab") ?? "all") as "all" | "people" | "rooms";

  if (q.length < 2) {
    return NextResponse.json({ people: [], rooms: [], query: q });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ people: [], rooms: [], query: q });
  }

  // Route is unauthenticated — cap at 60 searches/minute per caller so a bot
  // can't pin a Lambda doing 12 head-counts per request. Authed users keyed
  // by user id (much higher effective ceiling per IP).
  const { data: auth } = await supabase.auth.getUser();
  const limit = await enforceRateLimit({
    request,
    action: "search",
    max: 60,
    windowSeconds: 60,
    supabase,
    userId: auth.user?.id ?? null,
  });
  if (!limit.ok) {
    return rateLimitedResponse(limit.retryAfterSeconds);
  }

  const lower = normalizeTR(q);

  // Run people and rooms queries in parallel where applicable. For rooms we
  // need post counts per zodiac sign — do 12 parallel head-counts so we hit
  // the room_zodiac_sign index instead of loading every post row from the DB
  // (the old SELECT room_zodiac_sign FROM posts was unbounded and would scan
  // the full table on every search hit, including from anonymous users).
  const peoplePromise =
    tab !== "rooms"
      ? supabase.rpc("search_profiles", { p_query: q, p_limit: 12 })
      : Promise.resolve({ data: [] as ProfileResult[], error: null });

  // Fetch room post counts with a single aggregated RPC to replace 12 parallel
  // head-count queries. Falls back to the 12-query approach when the RPC is
  // unavailable so existing deployments aren't broken before migrations run.
  const roomCountsPromise =
    tab !== "people"
      ? supabase
          .rpc("get_room_post_counts")
          .then(({ data, error }) => {
            const errCode = String((error as { code?: string } | null)?.code ?? "");
            const errMsg = ((error as { message?: string } | null)?.message ?? "").toLowerCase();
            const isMissingRpc =
              errCode === "42883" ||
              errCode === "PGRST202" ||
              errMsg.includes("not found") ||
              errMsg.includes("could not find the function");

            if (!error && Array.isArray(data)) {
              const countMap = new Map(
                (data as Array<{ room_zodiac_sign: string; post_count: number }>).map((r) => [
                  r.room_zodiac_sign,
                  Number(r.post_count ?? 0),
                ]),
              );
              return ZODIAC_SIGNS.map((sign) => ({ sign, count: countMap.get(sign) ?? 0 }));
            }

            if (isMissingRpc) {
              // Fallback: 12 parallel head-counts (original approach)
              return Promise.all(
                ZODIAC_SIGNS.map((sign) =>
                  supabase
                    .from("posts")
                    .select("id", { count: "exact", head: true })
                    .eq("room_zodiac_sign", sign)
                    .eq("is_deleted", false)
                    .then((res) => ({ sign, count: res.count ?? 0 })),
                ),
              );
            }

            return ZODIAC_SIGNS.map((sign) => ({ sign, count: 0 }));
          })
      : Promise.resolve([] as Array<{ sign: ZodiacSign; count: number }>);

  const [peopleResult, postCounts] = await Promise.all([peoplePromise, roomCountsPromise]);

  // Build people results
  const people: ProfileResult[] = ((peopleResult.data as ProfileResult[] | null) ?? []).map((row) => ({
    id: String(row.id ?? ""),
    username: String(row.username ?? ""),
    display_name: String(row.display_name ?? ""),
    avatar_url: (row.avatar_url as string | null | undefined) ?? null,
    zodiac_sign: String(row.zodiac_sign ?? "leo"),
    bio: (row.bio as string | null | undefined) ?? null,
    xp_total: Number(row.xp_total ?? 0),
  }));

  // Build room results — filter by zodiac sign name / label
  let rooms: RoomResult[] = [];
  if (tab !== "people") {
    const postCountBySign: Record<string, number> = {};
    for (const { sign, count } of postCounts) {
      postCountBySign[sign] = count;
    }

    const matched = ZODIAC_SIGNS.filter((sign) => {
      const label = normalizeTR(formatZodiacSign(sign));
      const desc  = normalizeTR(ROOM_DESCRIPTIONS[sign]);
      // Match against normalized label, raw sign slug, or description
      return label.includes(lower) || normalizeTR(sign).includes(lower) || desc.includes(lower);
    });

    // If no zodiac name matches, show all rooms sorted by post count
    const candidates = matched.length > 0 ? matched : ZODIAC_SIGNS;
    rooms = candidates
      .map((sign) => ({
        sign,
        name: `${formatZodiacSign(sign)} Odası`,
        description: ROOM_DESCRIPTIONS[sign],
        post_count: postCountBySign[sign] ?? null,
      }))
      .sort((a, b) => (b.post_count ?? 0) - (a.post_count ?? 0))
      .slice(0, tab === "rooms" ? 12 : 4);
  }

  return NextResponse.json({ people, rooms, query: q });
}
