import { apiFailure, apiSuccess } from "@/lib/api/response";
import { getFunctionUrl } from "@/lib/config/env";
import type { ZodiacDailyAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { zodiacSigns } from "@/lib/domain/astrova";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getDateKey } from "@/lib/time/date-key";

const VALID_SIGNS = new Set<ZodiacSign>(zodiacSigns);
const SELECT =
  "id,date_key,zodiac_sign,energy,love,career,social,mood,advice,lucky_color,lucky_time,lucky_number,compatible_sign,generated_at";

function parseRow(row: Record<string, unknown>): ZodiacDailyAnalysis | null {
  const energy  = String(row.energy  ?? "").trim();
  const love    = String(row.love    ?? "").trim();
  const career  = String(row.career  ?? "").trim();
  const social  = String(row.social  ?? "").trim();
  const mood    = String(row.mood    ?? "").trim();
  const advice  = String(row.advice  ?? "").trim();
  if (!energy || !love || !career || !social || !mood || !advice) return null;

  return {
    id: String(row.id ?? ""),
    date_key: String(row.date_key ?? ""),
    zodiac_sign: row.zodiac_sign as ZodiacSign,
    energy, love, career, social, mood, advice,
    lucky_color:     typeof row.lucky_color    === "string" ? row.lucky_color    : undefined,
    lucky_time:      typeof row.lucky_time     === "string" ? row.lucky_time     : undefined,
    lucky_number:    typeof row.lucky_number   === "string" ? row.lucky_number   : undefined,
    compatible_sign: typeof row.compatible_sign === "string" ? row.compatible_sign : undefined,
    generated_at: String(row.generated_at ?? new Date().toISOString()),
  };
}

// POST /api/analiz/sign
// Body: { sign: ZodiacSign }
// On-demand lazy generation: check DB first, call Edge Function if missing.
// Called by the client when a user taps a zodiac card for the first time today.
export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return apiFailure("SERVICE_UNAVAILABLE", "Servis kullanılamıyor.", 503);

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  const body = (await request.json().catch(() => null)) as { sign?: string } | null;
  const sign = ((body?.sign ?? "").toLowerCase().trim()) as ZodiacSign;
  if (!VALID_SIGNS.has(sign)) {
    return apiFailure("INVALID_SIGN", "Geçersiz burç.", 400);
  }

  const dateKey = getDateKey();

  // 1. Serve from DB cache if today's analysis already exists
  const { data: existing } = await supabase
    .from("zodiac_daily_analyses")
    .select(SELECT)
    .eq("date_key", dateKey)
    .eq("zodiac_sign", sign)
    .limit(1)
    .maybeSingle();

  if (existing) {
    const parsed = parseRow(existing as unknown as Record<string, unknown>);
    if (parsed) return apiSuccess({ analysis: parsed, source: "existing" as const });
  }

  // 2. Generate via Edge Function (first request for this sign today)
  const functionUrl = getFunctionUrl("daily-zodiac");
  if (!functionUrl) {
    return apiFailure("PROVIDER_UNAVAILABLE", "Analiz servisi şu an kullanılamıyor.", 503);
  }

  try {
    const res = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ zodiac_sign: sign, date_key: dateKey }),
      signal: AbortSignal.timeout(35_000),
    });

    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      const msg = typeof payload?.error === "string" ? payload.error : "Analiz üretilemedi.";
      return apiFailure("GENERATION_FAILED", msg, 503);
    }

    // Edge Function wrote to DB — fetch the fresh row
    const { data: fresh } = await supabase
      .from("zodiac_daily_analyses")
      .select(SELECT)
      .eq("date_key", dateKey)
      .eq("zodiac_sign", sign)
      .limit(1)
      .maybeSingle();

    if (!fresh) return apiFailure("NOT_FOUND", "Analiz kaydedilemedi.", 500);

    const parsed = parseRow(fresh as unknown as Record<string, unknown>);
    if (!parsed) return apiFailure("INVALID_RESPONSE", "Analiz içeriği geçersiz.", 500);

    return apiSuccess({ analysis: parsed, source: "generated" as const });

  } catch (err) {
    const isTimeout = err instanceof Error &&
      (err.name === "AbortError" || err.name === "TimeoutError");
    console.error("[analiz/sign]", { sign, error: err instanceof Error ? err.message : "unknown" });
    return apiFailure(
      isTimeout ? "TIMEOUT" : "GENERATION_FAILED",
      isTimeout
        ? "Analiz hazırlanırken zaman aşıldı. Tekrar dene."
        : "Analiz şu an hazırlanamıyor. Tekrar dene.",
      isTimeout ? 504 : 503,
    );
  }
}
