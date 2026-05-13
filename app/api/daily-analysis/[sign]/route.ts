import { apiFailure, apiSuccess } from "@/lib/api/response";
import { getFunctionUrl } from "@/lib/config/env";
import type { SharedDailyAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { zodiacSigns } from "@/lib/domain/astrova";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getDateKey } from "@/lib/time/date-key";

const validSigns = new Set<ZodiacSign>(zodiacSigns);

function parseRow(row: Record<string, unknown>, sign: ZodiacSign, dateKey: string): SharedDailyAnalysis | null {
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
  const advice = String(
    content.advice ?? content.daily_note ?? row.advice ?? row.daily_note ?? "",
  ).trim();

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
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sign: string }> },
) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  const { sign: signParam } = await params;
  const sign = signParam?.toLowerCase().trim() as ZodiacSign;
  if (!validSigns.has(sign)) return apiFailure("INVALID_SIGN", "Geçersiz burç.", 400);

  const dateKey = getDateKey();

  // 1. Try shared cache table (written by Edge Function)
  try {
    const { data: cached } = await supabase
      .from("daily_horoscope_analysis_cache")
      .select("*")
      .eq("zodiac_sign", sign)
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();

    if (cached) {
      const analysis = parseRow(cached as unknown as Record<string, unknown>, sign, dateKey);
      if (analysis) return apiSuccess({ analysis, source: "cache" });
    }
  } catch {
    // Cache table may have different RLS — fall through to generation
  }

  // 2. Generate via Edge Function (lazy, first request of day)
  const functionUrl = getFunctionUrl("generate-horoscope");
  if (!functionUrl) {
    return apiFailure(
      "PROVIDER_UNAVAILABLE",
      "Analiz servisi şu anda kullanılamıyor.",
      503,
    );
  }

  try {
    const res = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ zodiac_sign: sign, date: dateKey, language: "tr" }),
      signal: AbortSignal.timeout(28000),
    });

    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (!res.ok || !payload) {
      return apiFailure(
        "GENERATION_FAILED",
        "Analiz şu an hazırlanamıyor. Biraz sonra tekrar dene.",
        503,
      );
    }

    const src = ((payload.analysis ?? payload) as Record<string, unknown>) || payload;
    const analysis = parseRow(src, sign, dateKey);

    if (!analysis) {
      return apiFailure(
        "INVALID_RESPONSE",
        "Analiz içeriği geçersiz. Biraz sonra tekrar dene.",
        500,
      );
    }

    return apiSuccess({ analysis, source: payload.source ?? "generated" });
  } catch (err) {
    if (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) {
      return apiFailure(
        "TIMEOUT",
        "Analiz hazırlanırken zaman aşıldı. Biraz sonra tekrar dene.",
        504,
      );
    }
    console.error("[daily-analysis] generation failed", {
      sign,
      error: err instanceof Error ? err.message : "unknown",
    });
    return apiFailure(
      "GENERATION_FAILED",
      "Analiz şu an hazırlanamıyor. Biraz sonra tekrar dene.",
      503,
    );
  }
}
