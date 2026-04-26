import {
  type DailyHoroscopeAnalysis,
  type DailyHoroscopeSummary,
  type ZodiacRoomSummary,
  zodiacSigns,
  type ZodiacSign,
} from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const roomDescriptions: Record<ZodiacSign, string> = {
  aries: "Cesaret dolu Koç enerjisinin paylaşımları burada toplanır.",
  taurus: "Boğa odasında huzur, güven ve keyifli sohbetler öne çıkar.",
  gemini: "İkizler odasında merak, sohbet ve hızlı fikir akışı eksik olmaz.",
  cancer: "Yengeç odası duyguları, sezgileri ve yakın bağları konuşur.",
  leo: "Aslan odası görünürlük, özgüven ve yaratıcı ifade alanıdır.",
  virgo: "Başak odasında düzenli, ince düşünülmüş ve faydalı paylaşımlar öne çıkar.",
  libra: "Terazi odası uyum, ilişkiler ve estetik bakışla şekillenir.",
  scorpio: "Akrep odasında derinlik, dönüşüm ve güçlü sezgiler konuşulur.",
  sagittarius: "Yay odası keşif, macera ve büyük resmi sevenleri buluşturur.",
  capricorn: "Oğlak odasında hedefler, sabır ve kalıcı ilerleme ön plandadır.",
  aquarius: "Kova odası özgün fikirleri ve topluluk vizyonunu bir araya getirir.",
  pisces: "Balık odası sezgi, ilham ve duygusal akışla doludur.",
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function getDailyHoroscopeSummary(sign: ZodiacSign | null | undefined) {
  if (!sign) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const { data } = await supabase
    .from("daily_horoscopes")
    .select("zodiac_sign,date,headline,short_summary,energy_hint")
    .eq("zodiac_sign", sign)
    .eq("date", todayKey())
    .limit(1)
    .maybeSingle();

  if (!data) {
    return null;
  }

  return {
    zodiac_sign: data.zodiac_sign as ZodiacSign,
    date: String(data.date),
    headline: (data.headline as string | null | undefined) ?? null,
    short_summary: (data.short_summary as string | null | undefined) ?? null,
    energy_hint: (data.energy_hint as string | null | undefined) ?? null,
  } satisfies DailyHoroscopeSummary;
}

export async function getOwnDetailedAnalysis(sign: ZodiacSign | null | undefined) {
  if (!sign) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data } = await supabase
    .from("daily_horoscope_analyses")
    .select("user_id,date_key,zodiac_sign,general,love,money,career,social,advice,generated_at")
    .eq("user_id", user.id)
    .eq("date_key", todayKey())
    .limit(1)
    .maybeSingle();

  if (!data) {
    return null;
  }

  return {
    user_id: String(data.user_id),
    date_key: String(data.date_key),
    zodiac_sign: data.zodiac_sign as ZodiacSign,
    general: String(data.general ?? ""),
    love: String(data.love ?? ""),
    money: String(data.money ?? ""),
    career: String(data.career ?? ""),
    social: String(data.social ?? ""),
    advice: String(data.advice ?? ""),
    generated_at: String(data.generated_at ?? ""),
  } satisfies DailyHoroscopeAnalysis;
}

export async function getZodiacRoomSummaries(): Promise<ZodiacRoomSummary[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return zodiacSigns.map((sign) => ({
      sign,
      name: `${formatZodiacSign(sign)} Odası`,
      description: roomDescriptions[sign],
      todayPreview: null,
      postCount: null,
    }));
  }

  const today = todayKey();
  const countsAndPreviews = await Promise.all(
    zodiacSigns.map(async (sign) => {
      const [{ count }, { data: horoscope }] = await Promise.all([
        supabase
          .from("posts")
          .select("id", { count: "exact", head: true })
          .eq("room_zodiac_sign", sign),
        supabase
          .from("daily_horoscopes")
          .select("short_summary")
          .eq("zodiac_sign", sign)
          .eq("date", today)
          .limit(1)
          .maybeSingle(),
      ]);

      return {
        sign,
        postCount: count ?? null,
        todayPreview: (horoscope?.short_summary as string | null | undefined) ?? null,
      };
    }),
  );

  return countsAndPreviews.map((item) => ({
    sign: item.sign,
    name: `${formatZodiacSign(item.sign)} Odası`,
    description: roomDescriptions[item.sign],
    todayPreview: item.todayPreview,
    postCount: item.postCount,
  }));
}

export function getRoomDescription(sign: ZodiacSign) {
  return roomDescriptions[sign];
}
