import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatZodiacSign } from "@/lib/format/astrova";
import type { ZodiacSign } from "@/lib/domain/astrova";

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

  const lower = q.toLowerCase();

  // Run people and rooms queries in parallel where applicable
  const [peopleResult, postCountsResult] = await Promise.all([
    tab !== "rooms"
      ? supabase
          .rpc("search_profiles", { p_query: q, p_limit: 12 })
          .then((res) => res)
      : Promise.resolve({ data: [] as ProfileResult[], error: null }),

    tab !== "people"
      ? supabase
          .from("posts")
          .select("room_zodiac_sign")
          .not("room_zodiac_sign", "is", null)
          .then((res) => res)
      : Promise.resolve({ data: [] as Array<{ room_zodiac_sign: string | null }>, error: null }),
  ]);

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
    for (const row of postCountsResult.data ?? []) {
      const sign = row.room_zodiac_sign;
      if (sign) postCountBySign[sign] = (postCountBySign[sign] ?? 0) + 1;
    }

    const matched = ZODIAC_SIGNS.filter((sign) => {
      const label = formatZodiacSign(sign).toLowerCase();
      return label.includes(lower) || sign.startsWith(lower) || ROOM_DESCRIPTIONS[sign].toLowerCase().includes(lower);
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
