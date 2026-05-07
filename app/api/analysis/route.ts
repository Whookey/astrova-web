import { apiFailure, apiSuccess } from "@/lib/api/response";
import { getFunctionUrl } from "@/lib/config/env";
import type { DailyHoroscopeAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { getCurrentUserProfile } from "@/lib/queries/profiles";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getDateKey } from "@/lib/time/date-key";

const genericAnalysisError = "Detaylı analiz şu anda hazırlanamadı. Kısa bir süre sonra tekrar dene.";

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
  source?: "existing" | "generated";
  cooldown_text?: string;
  error?: string;
} & Partial<DailyHoroscopeAnalysis>;

async function getTodayAnalysis(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  userId: string,
  dateKey: string,
) {
  const { data } = await supabase
    .from("daily_horoscope_analyses")
    .select("user_id,date_key,zodiac_sign,general,love,money,career,social,advice,generated_at,raw_content")
    .eq("user_id", userId)
    .eq("date_key", dateKey)
    .limit(1)
    .maybeSingle();

  return (data ?? null) as DailyHoroscopeAnalysis | null;
}

function toAnalysis(payload: AnalysisPayload, fallbackUserId: string, fallbackDateKey: string, fallbackSign: ZodiacSign) {
  const source = payload.analysis ?? payload;
  if (!source.general || !source.love || !source.money || !source.career || !source.social || !source.advice) {
    return null;
  }

  return {
    user_id: String(source.user_id ?? fallbackUserId),
    date_key: String(source.date_key ?? fallbackDateKey),
    zodiac_sign: (source.zodiac_sign as ZodiacSign | undefined) ?? fallbackSign,
    analysis_type: "free",
    general: String(source.general),
    love: String(source.love),
    money: String(source.money),
    career: String(source.career),
    social: String(source.social),
    advice: String(source.advice),
    generated_at: String(source.generated_at ?? new Date().toISOString()),
  } satisfies DailyHoroscopeAnalysis;
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const profile = await getCurrentUserProfile();

  if (!profile || !session?.access_token) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  const dateKey = getDateKey();
  const today = await getTodayAnalysis(supabase, profile.id, dateKey);
  if (today) {
    return apiSuccess({ analysis: today, source: "existing" });
  }

  const body = (await request.json().catch(() => null)) as { zodiacSign?: string } | null;
  const requestSign = String(body?.zodiacSign ?? "").trim().toLowerCase() as ZodiacSign;
  const zodiacSign = validSigns.has(requestSign) ? requestSign : profile.zodiac_sign;

  if (!validSigns.has(zodiacSign)) {
    return apiFailure("INVALID_ZODIAC", "Burç bilgisi eksik görünüyor.", 400);
  }

  const functionUrl = getFunctionUrl("generate-horoscope");
  if (!functionUrl) {
    return apiFailure("ANALYSIS_PROVIDER_UNAVAILABLE", genericAnalysisError, 503);
  }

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
    if (!analysis) {
      return apiFailure("ANALYSIS_INVALID_PAYLOAD", genericAnalysisError, 500);
    }

    await supabase.from("daily_horoscope_analyses").upsert(
      {
        user_id: analysis.user_id,
        date_key: analysis.date_key,
        zodiac_sign: analysis.zodiac_sign,
        analysis_type: analysis.analysis_type ?? "free",
        general: analysis.general,
        love: analysis.love,
        money: analysis.money,
        career: analysis.career,
        social: analysis.social,
        advice: analysis.advice,
        generated_at: analysis.generated_at,
        raw_content: JSON.stringify(analysis),
      },
      { onConflict: "user_id,date_key" },
    );

    return apiSuccess({ analysis, source: payload.source ?? "generated", cooldownText: payload.cooldown_text ?? null });
  } catch (error) {
    console.error("analysis route failed", {
      scope: "analysis_route_post",
      userId: profile.id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("ANALYSIS_CREATE_FAILED", genericAnalysisError, 500);
  }
}
