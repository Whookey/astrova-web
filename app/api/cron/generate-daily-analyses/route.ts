import { apiFailure, apiSuccess } from "@/lib/api/response";
import { cronSecret, getFunctionUrl, supabaseServiceRoleKey } from "@/lib/config/env";
import type { ZodiacSign } from "@/lib/domain/astrova";
import { zodiacSigns } from "@/lib/domain/astrova";
import { getDateKey } from "@/lib/time/date-key";

// Called by an external cron service (GitHub Actions, Upstash, etc.)
// Headers: x-cron-secret: <CRON_SECRET>
// Body (optional): { "sign": "aries" }   → generate single sign
//                  { "signs": ["aries", "taurus"] } → generate specific signs
//                  {}                     → generate all 12 signs

async function generateSign(
  sign: ZodiacSign,
  functionUrl: string,
  authKey: string,
  dateKey: string,
): Promise<{ sign: ZodiacSign; status: string }> {
  try {
    const res = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authKey}`,
      },
      body: JSON.stringify({ zodiac_sign: sign, date: dateKey, language: "tr" }),
      signal: AbortSignal.timeout(28000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[cron] sign generation failed", { sign, status: res.status, text });
      return { sign, status: `error:${res.status}` };
    }

    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const source = typeof payload?.source === "string" ? payload.source : "generated";
    return { sign, status: source };
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
    console.error("[cron] sign generation exception", {
      sign,
      error: err instanceof Error ? err.message : "unknown",
    });
    return { sign, status: isTimeout ? "timeout" : "error" };
  }
}

export async function POST(request: Request) {
  // Verify secret — accept both header forms
  const secretHeader =
    request.headers.get("x-cron-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!cronSecret || secretHeader !== cronSecret) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  const functionUrl = getFunctionUrl("generate-horoscope");
  if (!functionUrl) {
    return apiFailure("CONFIG_ERROR", "Edge Function URL yapılandırılmamış.", 503);
  }

  const authKey = supabaseServiceRoleKey;
  if (!authKey) {
    return apiFailure(
      "CONFIG_ERROR",
      "SUPABASE_SERVICE_ROLE_KEY yapılandırılmamış. Netlify env vars kontrol et.",
      503,
    );
  }

  const dateKey = getDateKey();

  // Determine which signs to generate
  const body = (await request.json().catch(() => ({}))) as {
    sign?: string;
    signs?: string[];
  };

  let targetSigns: ZodiacSign[];
  const validSet = new Set<string>(zodiacSigns);

  if (typeof body.sign === "string" && validSet.has(body.sign)) {
    targetSigns = [body.sign as ZodiacSign];
  } else if (Array.isArray(body.signs)) {
    targetSigns = body.signs.filter((s) => validSet.has(s)) as ZodiacSign[];
  } else {
    targetSigns = [...zodiacSigns];
  }

  if (targetSigns.length === 0) {
    return apiFailure("INVALID_SIGN", "Geçersiz burç listesi.", 400);
  }

  const results: Record<string, string> = {};

  // Generate in batches of 3 to stay within rate limits
  // Each batch fires in parallel; wait 6 s between batches
  const BATCH_SIZE = 3;
  for (let i = 0; i < targetSigns.length; i += BATCH_SIZE) {
    const batch = targetSigns.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map((sign) => generateSign(sign, functionUrl, authKey, dateKey)),
    );
    for (const { sign, status } of batchResults) {
      results[sign] = status;
    }

    // Small delay between batches to respect any global rate limits
    if (i + BATCH_SIZE < targetSigns.length) {
      await new Promise<void>((resolve) => setTimeout(resolve, 6000));
    }
  }

  const successCount = Object.values(results).filter(
    (s) => !s.startsWith("error") && s !== "timeout",
  ).length;

  return apiSuccess({
    date: dateKey,
    generated: successCount,
    total: targetSigns.length,
    results,
  });
}
