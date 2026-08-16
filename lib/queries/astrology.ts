import {
  type DailyHoroscopeAnalysis,
  type DailyHoroscopeSummary,
  type SharedDailyAnalysis,
  type ZodiacDailyAnalysis,
  type ZodiacRoomSummary,
  zodiacSigns,
  type ZodiacSign,
} from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";
import {
  buildDailyHoroscope,
  type DailyHoroscopeContent,
} from "@/lib/content/daily-horoscope-content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { getDateKey } from "@/lib/time/date-key";

const roomDescriptions: Record<ZodiacSign, string> = {
  aries: "Cesur Koç enerjisinin paylaşımları burada toplanır.",
  taurus: "Boğa odasında huzur, güven ve keyifli sohbetler öne çıkar.",
  gemini: "İkizler odasında merak ve hızlı fikir akışı eksik olmaz.",
  cancer: "Yengeç odasında duygular, sezgiler ve yakın bağlar konuşulur.",
  leo: "Aslan odası görünürlük, özgüven ve yaratıcılık alanıdır.",
  virgo: "Başak odasında düzenli ve faydalı paylaşımlar öne çıkar.",
  libra: "Terazi odası uyum, ilişkiler ve estetik bakışla şekillenir.",
  scorpio: "Akrep odasında derinlik, dönüşüm ve güçlü sezgiler konuşulur.",
  sagittarius: "Yay odası keşif, macera ve büyük resmi sevenleri buluşturur.",
  capricorn: "Oğlak odasında hedefler, sabır ve kalıcı ilerleme öndedir.",
  aquarius: "Kova odası özgün fikirleri ve topluluk vizyonunu bir araya getirir.",
  pisces: "Balık odası sezgi, ilham ve duygusal akışla doludur.",
};

const fallbackEnergyBySign: Record<ZodiacSign, string> = {
  aries: "Hızlı ve cesur",
  taurus: "Sakin ve dengeli",
  gemini: "Meraklı ve canlı",
  cancer: "Duygusal ve sezgisel",
  leo: "Güçlü ve görünür",
  virgo: "Düzenli ve net",
  libra: "Uyumlu ve zarif",
  scorpio: "Derin ve odaklı",
  sagittarius: "Özgür ve neşeli",
  capricorn: "Kararlı ve sabırlı",
  aquarius: "Yenilikçi ve özgün",
  pisces: "Yumuşak ve ilhamlı",
};

function fallbackSummary(sign: ZodiacSign, dateKey: string): DailyHoroscopeSummary {
  return {
    zodiac_sign: sign,
    date: dateKey,
    headline: `${formatZodiacSign(sign)} için kısa özet`,
    short_summary:
      "Bugün odağını sade tutman işleri kolaylaştırabilir. Net ama küçük adımlar gününü daha dengeli taşıyabilir.",
    energy_hint: fallbackEnergyBySign[sign],
    is_fallback: true,
  };
}

function parseSharedCacheRow(
  row: Record<string, unknown>,
  sign: ZodiacSign,
  dateKey: string,
): SharedDailyAnalysis | null {
  let content: Record<string, unknown> = row;

  if (typeof row.content === "object" && row.content !== null) {
    content = row.content as Record<string, unknown>;
  } else if (typeof row.raw_content === "string") {
    try {
      content = JSON.parse(row.raw_content) as Record<string, unknown>;
    } catch {
      content = row;
    }
  }

  const general = String(content.general ?? row.general ?? "").trim();
  const love = String(content.love ?? row.love ?? "").trim();
  const money = String(content.money ?? row.money ?? "").trim();
  const career = String(content.career ?? row.career ?? "").trim();
  const social = String(content.social ?? row.social ?? "").trim();
  const advice = String(content.advice ?? content.daily_note ?? row.advice ?? row.daily_note ?? "").trim();

  if (!general || !love || !money || !career || !social || !advice) return null;

  return {
    zodiac_sign: sign,
    date_key: dateKey,
    summary:
      typeof (content.summary ?? row.summary) === "string"
        ? String(content.summary ?? row.summary)
        : undefined,
    general,
    love,
    money,
    career,
    social,
    advice,
    lucky_time:
      typeof (content.lucky_time ?? row.lucky_time) === "string"
        ? String(content.lucky_time ?? row.lucky_time)
        : undefined,
    compatible_energy:
      typeof (content.compatible_energy ?? row.compatible_energy) === "string"
        ? String(content.compatible_energy ?? row.compatible_energy)
        : undefined,
    watch_out:
      typeof (content.watch_out ?? row.watch_out) === "string"
        ? String(content.watch_out ?? row.watch_out)
        : undefined,
    generated_at: String(
      content.generated_at ?? row.generated_at ?? row.created_at ?? new Date().toISOString(),
    ),
  } satisfies SharedDailyAnalysis;
}

export async function getSharedDailyAnalysis(sign: ZodiacSign): Promise<SharedDailyAnalysis | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const dateKey = getDateKey();

  try {
    const { data } = await supabase
      .from("daily_horoscope_analysis_cache")
      .select("*")
      .eq("zodiac_sign", sign)
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();

    if (data) {
      const parsed = parseSharedCacheRow(data as unknown as Record<string, unknown>, sign, dateKey);
      if (parsed) return parsed;
    }
  } catch {
    // Cache table may have different RLS or schema — fall through
  }

  return null;
}

export async function getDailyHoroscopeSummary(sign: ZodiacSign | null | undefined) {
  if (!sign) {
    return null;
  }

  const dateKey = getDateKey();
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fallbackSummary(sign, dateKey);
  }

  try {
    const { data } = await supabase
      .from("daily_horoscopes")
      .select("zodiac_sign,date,headline,short_summary,energy_hint")
      .eq("zodiac_sign", sign)
      .eq("date", dateKey)
      .limit(1)
      .maybeSingle();

    if (!data) {
      return fallbackSummary(sign, dateKey);
    }

    return {
      zodiac_sign: data.zodiac_sign as ZodiacSign,
      date: String(data.date),
      headline: (data.headline as string | null | undefined) ?? null,
      short_summary: (data.short_summary as string | null | undefined) ?? null,
      energy_hint: (data.energy_hint as string | null | undefined) ?? null,
      is_fallback: false,
    } satisfies DailyHoroscopeSummary;
  } catch (error) {
    console.error("daily horoscope fetch failed", {
      scope: "getDailyHoroscopeSummary",
      sign,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return fallbackSummary(sign, dateKey);
  }
}

export async function getOwnDetailedAnalysis(sign: ZodiacSign | null | undefined) {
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

  const todayKey = getDateKey();
  const [selectedResult, todayResult] = await Promise.all([
    sign
      ? supabase
          .from("daily_horoscope_analyses")
          .select("user_id,date_key,zodiac_sign,analysis_type,general,love,money,career,social,advice,generated_at,raw_content,language")
          .eq("user_id", user.id)
          .eq("date_key", todayKey)
          .eq("language", "tr")
          .eq("zodiac_sign", sign)
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("daily_horoscope_analyses")
      .select("user_id,date_key,zodiac_sign,analysis_type,general,love,money,career,social,advice,generated_at,raw_content,language")
      .eq("user_id", user.id)
      .eq("date_key", todayKey)
      .eq("language", "tr")
      .limit(1)
      .maybeSingle(),
  ]);

  const selectedAnalysis = parseAnalysisRow(selectedResult.data);
  const todayAnalysis = parseAnalysisRow(todayResult.data);
  return { selectedAnalysis, todayAnalysis };
}

function parseAnalysisRow(
  data:
    | {
        user_id: unknown;
        date_key: unknown;
        zodiac_sign: unknown;
        analysis_type?: unknown;
        general?: unknown;
        love?: unknown;
        money?: unknown;
        career?: unknown;
        social?: unknown;
        advice?: unknown;
        generated_at?: unknown;
        raw_content?: unknown;
      }
    | null
    | undefined,
) {
  if (!data) return null;
  let extra: Record<string, unknown> = {};
  if (typeof data.raw_content === "string" && data.raw_content.trim().startsWith("{")) {
    try {
      extra = JSON.parse(data.raw_content) as Record<string, unknown>;
    } catch {
      extra = {};
    }
  }

  const parsed = {
    user_id: String(data.user_id),
    date_key: String(data.date_key),
    zodiac_sign: data.zodiac_sign as ZodiacSign,
    analysis_type: (data.analysis_type as "free" | "premium" | undefined) ?? "free",
    summary: typeof extra.summary === "string" ? extra.summary : undefined,
    general: String(data.general ?? ""),
    love: String(data.love ?? ""),
    money: String(data.money ?? ""),
    career: String(data.career ?? ""),
    social: String(data.social ?? ""),
    advice: String(data.advice ?? ""),
    lucky_time: typeof extra.lucky_time === "string" ? extra.lucky_time : undefined,
    compatible_energy: typeof extra.compatible_energy === "string" ? extra.compatible_energy : undefined,
    watch_out: typeof extra.watch_out === "string" ? extra.watch_out : undefined,
    generated_at: String(data.generated_at ?? ""),
  } satisfies DailyHoroscopeAnalysis;
  return isRenderableAnalysis(parsed) ? parsed : null;
}

function isRenderableAnalysis(analysis: DailyHoroscopeAnalysis) {
  // Only the core fields are required for rendering. Optional fields (summary,
  // lucky_time, compatible_energy, watch_out) may be absent in older rows.
  const required = [
    analysis.general,
    analysis.love,
    analysis.social,
    analysis.career,
    analysis.money,
    analysis.advice,
  ];
  if (required.some((value) => !value || value.trim().length < 8)) return false;
  const text = required.join(" ").toLowerCase();
  if (text.includes("boğa enerjisinde hızlı tepkiler")) return false;
  if (text.includes("maddi konularda plansiz harcamalari")) return false;
  return true;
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

  const today = getDateKey();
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

// ---------------------------------------------------------------------------
// New shared daily zodiac analyses (zodiac_daily_analyses table)
// ---------------------------------------------------------------------------

function parseZodiacAnalysisRow(row: Record<string, unknown>): ZodiacDailyAnalysis | null {
  const energy = String(row.energy ?? "").trim();
  const love = String(row.love ?? "").trim();
  const career = String(row.career ?? "").trim();
  const social = String(row.social ?? "").trim();
  const mood = String(row.mood ?? "").trim();
  const advice = String(row.advice ?? "").trim();
  if (!energy || !love || !career || !social || !mood || !advice) return null;

  return {
    id: String(row.id ?? ""),
    date_key: String(row.date_key ?? ""),
    zodiac_sign: row.zodiac_sign as ZodiacSign,
    energy,
    love,
    career,
    social,
    mood,
    advice,
    lucky_color: typeof row.lucky_color === "string" ? row.lucky_color : undefined,
    lucky_time: typeof row.lucky_time === "string" ? row.lucky_time : undefined,
    lucky_number: typeof row.lucky_number === "string" ? row.lucky_number : undefined,
    compatible_sign: typeof row.compatible_sign === "string" ? row.compatible_sign : undefined,
    generated_at: String(row.generated_at ?? new Date().toISOString()),
  };
}

// Public daily horoscope for the prerendered /horoscope/daily/[sign] pages.
//
// Always returns renderable content: the deterministic generator is the base,
// and any editorial/AI row already in the database is layered on top. A public
// page must never render empty just because the cache is cold or the daily job
// has not run yet.
export async function getPublicDailyHoroscope(
  sign: ZodiacSign,
  dateKey: string,
): Promise<DailyHoroscopeContent> {
  const generated = buildDailyHoroscope(sign, dateKey);
  const supabase = createPublicSupabaseClient();
  if (!supabase) return generated;

  try {
    const { data } = await supabase
      .from("zodiac_daily_analyses")
      .select("energy,love,career,social,mood,advice,lucky_color,lucky_time,lucky_number,compatible_sign")
      .eq("date_key", dateKey)
      .eq("zodiac_sign", sign)
      .limit(1)
      .maybeSingle();

    if (!data) return generated;

    const row = data as Record<string, unknown>;
    const text = (value: unknown) =>
      typeof value === "string" && value.trim().length >= 10 ? value.trim() : null;

    const energy = text(row.energy);
    const love = text(row.love);
    const career = text(row.career);
    const advice = text(row.advice);
    const mood = text(row.mood);

    // Only replace the sections the row actually carries; keep the generated
    // copy for everything else so the page never loses a section.
    const sections = generated.sections.map((section) => {
      if (section.key === "genel" && energy) return { ...section, body: energy };
      if (section.key === "ask" && love) return { ...section, body: love };
      if (section.key === "kariyer" && career) return { ...section, body: career };
      if (section.key === "enerji" && mood) return { ...section, body: mood };
      return section;
    });

    const luckyNumber = Number(row.lucky_number);
    const compatible = String(row.compatible_sign ?? "");

    return {
      ...generated,
      summary: energy ?? generated.summary,
      sections,
      advice: advice ?? generated.advice,
      luckyColor: text(row.lucky_color) ?? generated.luckyColor,
      luckyTime: text(row.lucky_time) ?? generated.luckyTime,
      luckyNumber: Number.isFinite(luckyNumber) && luckyNumber > 0 ? luckyNumber : generated.luckyNumber,
      compatibleSign: zodiacSigns.includes(compatible as ZodiacSign)
        ? (compatible as ZodiacSign)
        : generated.compatibleSign,
      source: "editorial",
    };
  } catch {
    return generated;
  }
}

export async function getTodayZodiacAnalyses(): Promise<ZodiacDailyAnalysis[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const dateKey = getDateKey();

  try {
    const { data } = await supabase
      .from("zodiac_daily_analyses")
      .select("id,date_key,zodiac_sign,energy,love,career,social,mood,advice,lucky_color,lucky_time,lucky_number,compatible_sign,generated_at")
      .eq("date_key", dateKey)
      .order("zodiac_sign");

    if (!data) return [];
    return data
      .map((row) => parseZodiacAnalysisRow(row as unknown as Record<string, unknown>))
      .filter((item): item is ZodiacDailyAnalysis => item !== null);
  } catch {
    return [];
  }
}
