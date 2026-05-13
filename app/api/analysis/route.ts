import { apiFailure, apiSuccess } from "@/lib/api/response";
import { getFunctionUrl } from "@/lib/config/env";
import type { DailyHoroscopeAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getCurrentUserProfile } from "@/lib/queries/profiles";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getDateKey } from "@/lib/time/date-key";

const genericAnalysisError = "Analiz oluşturulamadı. Lütfen biraz sonra tekrar dene.";

const validSigns = new Set<ZodiacSign>([
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
]);

type AnalysisPayload = {
  analysis?: DailyHoroscopeAnalysis;
  source?: "existing" | "generated" | "shared_cache";
  quota_used_for?: ZodiacSign;
  used_analysis?: DailyHoroscopeAnalysis;
  error?: string;
} & Partial<DailyHoroscopeAnalysis>;

async function getTodayAnalysis(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  userId: string,
  dateKey: string,
) {
  const { data } = await supabase
    .from("daily_horoscope_analyses")
    .select("user_id,date_key,zodiac_sign,analysis_type,general,love,money,career,social,advice,generated_at,raw_content,language")
    .eq("user_id", userId)
    .eq("date_key", dateKey)
    .eq("language", "tr")
    .limit(1)
    .maybeSingle();
  return parseAnalysisRow(data);
}

function parseAnalysisRow(data: Record<string, unknown> | null | undefined) {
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
    user_id: String(data.user_id ?? ""),
    date_key: String(data.date_key ?? ""),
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
    generated_at: String(data.generated_at ?? new Date().toISOString()),
  } satisfies DailyHoroscopeAnalysis;
  return isRenderableAnalysis(parsed) ? parsed : null;
}

function toAnalysis(payload: AnalysisPayload, fallbackUserId: string, fallbackDateKey: string, fallbackSign: ZodiacSign) {
  const source = payload.analysis ?? payload;
  if (!source.general || !source.love || !source.money || !source.career || !source.social || !source.advice) return null;

  const parsed = {
    user_id: String(source.user_id ?? fallbackUserId),
    date_key: String(source.date_key ?? fallbackDateKey),
    zodiac_sign: (source.zodiac_sign as ZodiacSign | undefined) ?? fallbackSign,
    analysis_type: "free",
    summary: typeof source.summary === "string" ? source.summary : undefined,
    general: String(source.general),
    love: String(source.love),
    money: String(source.money),
    career: String(source.career),
    social: String(source.social),
    advice: String(source.advice),
    lucky_time: typeof source.lucky_time === "string" ? source.lucky_time : undefined,
    compatible_energy: typeof source.compatible_energy === "string" ? source.compatible_energy : undefined,
    watch_out: typeof source.watch_out === "string" ? source.watch_out : undefined,
    generated_at: String(source.generated_at ?? new Date().toISOString()),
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

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const profile = await getCurrentUserProfile();

  if (!profile || !session?.access_token) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  const body = (await request.json().catch(() => null)) as { zodiacSign?: string } | null;
  const requestSign = String(body?.zodiacSign ?? "").trim().toLowerCase() as ZodiacSign;
  const zodiacSign = validSigns.has(requestSign) ? requestSign : profile.zodiac_sign;
  if (!validSigns.has(zodiacSign)) return apiFailure("INVALID_ZODIAC", "Burç bilgisi eksik görünüyor.", 400);

  const dateKey = getDateKey();
  const today = await getTodayAnalysis(supabase, profile.id, dateKey);
  if (today && today.zodiac_sign === zodiacSign) {
    return apiSuccess({ analysis: today, source: "existing", usedAnalysis: today });
  }
  if (today && today.zodiac_sign !== zodiacSign) {
    return apiFailure(
      "ANALYSIS_DAILY_LIMIT_REACHED",
      `Bugünkü detaylı analiz hakkını ${formatZodiacSign(today.zodiac_sign as ZodiacSign)} için kullandın. Yarın tekrar deneyebilirsin.`,
      429,
    );
  }

  const functionUrl = getFunctionUrl("generate-horoscope");
  if (!functionUrl) return apiFailure("ANALYSIS_PROVIDER_UNAVAILABLE", genericAnalysisError, 503);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    const response = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        zodiac_sign: zodiacSign,
        date: dateKey,
        language: "tr",
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const payload = (await response.json().catch(() => null)) as AnalysisPayload | null;
    if (!response.ok || !payload) {
      const message = payload?.error || genericAnalysisError;
      return apiFailure("ANALYSIS_CREATE_FAILED", message, response.status === 429 ? 429 : 500);
    }

    const analysis = toAnalysis(payload, profile.id, dateKey, zodiacSign);
    if (!analysis) return apiFailure("ANALYSIS_INVALID_PAYLOAD", genericAnalysisError, 500);

    if (analysis.zodiac_sign !== zodiacSign) {
      return apiFailure(
        "ANALYSIS_MISMATCH",
        `Bugünkü detaylı analiz hakkını ${formatZodiacSign(analysis.zodiac_sign)} için kullandın. Yarın tekrar deneyebilirsin.`,
        429,
      );
    }

    const rawContent = JSON.stringify({
      summary: analysis.summary ?? "",
      general: analysis.general,
      love: analysis.love,
      social: analysis.social,
      career: analysis.career,
      money: analysis.money,
      daily_note: analysis.advice,
      lucky_time: analysis.lucky_time ?? "",
      compatible_energy: analysis.compatible_energy ?? "",
      watch_out: analysis.watch_out ?? "",
    });

    await supabase.from("daily_horoscope_analyses").upsert(
      {
        user_id: analysis.user_id,
        date_key: analysis.date_key,
        zodiac_sign: analysis.zodiac_sign,
        language: "tr",
        analysis_type: analysis.analysis_type ?? "free",
        general: analysis.general,
        love: analysis.love,
        money: analysis.money,
        career: analysis.career,
        social: analysis.social,
        advice: analysis.advice,
        generated_at: analysis.generated_at,
        raw_content: rawContent,
      },
      { onConflict: "user_id,language,date_key" },
    );

    return apiSuccess({ analysis, source: payload.source ?? "generated", usedAnalysis: analysis });
  } catch (error) {
    console.error("analysis route failed", {
      scope: "analysis_route_post",
      userId: profile.id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("ANALYSIS_CREATE_FAILED", genericAnalysisError, 500);
  }
}
