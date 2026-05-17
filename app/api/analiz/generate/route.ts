import { apiFailure, apiSuccess } from "@/lib/api/response";
import { cronSecret, getFunctionUrl } from "@/lib/config/env";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { getDateKey } from "@/lib/time/date-key";

// Called by an external daily cron at 03:00 Istanbul time.
// Headers: x-cron-secret: <CRON_SECRET>
// Body (optional): { "sign": "aries" }            → single sign
//                  { "signs": ["aries","taurus"] } → specific signs
//                  {}                              → all 12 signs
//
// Also accepts { "force": true } to regenerate even if an analysis exists today.

const VALID_SIGNS = new Set<ZodiacSign>(zodiacSigns);
const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 5000;

async function generateSign(
  sign: ZodiacSign,
  functionUrl: string,
  serviceKey: string,
  dateKey: string,
  force: boolean,
): Promise<{ sign: ZodiacSign; status: string }> {
  try {
    const res = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ zodiac_sign: sign, date_key: dateKey, force }),
      signal: AbortSignal.timeout(35_000),
    });

    const payload = await res.json().catch(() => null) as Record<string, unknown> | null;

    if (!res.ok) {
      const msg = typeof payload?.error === "string" ? payload.error : `http_${res.status}`;
      console.error("[analiz/generate] sign failed", { sign, status: res.status, msg });
      return { sign, status: `error:${res.status}` };
    }

    const source = typeof payload?.source === "string" ? payload.source : "generated";
    return { sign, status: source };
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
    console.error("[analiz/generate] exception", { sign, error: err instanceof Error ? err.message : "unknown" });
    return { sign, status: isTimeout ? "timeout" : "error" };
  }
}

export async function POST(request: Request) {
  // Verify cron secret — accept both header forms
  const secretHeader =
    request.headers.get("x-cron-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!cronSecret || secretHeader !== cronSecret) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  const functionUrl = getFunctionUrl("daily-zodiac");
  if (!functionUrl) {
    return apiFailure("CONFIG_ERROR", "Edge Function URL yapılandırılmamış.", 503);
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!serviceKey) {
    return apiFailure("CONFIG_ERROR", "SUPABASE_SERVICE_ROLE_KEY eksik.", 503);
  }

  const body = await request.json().catch(() => ({})) as {
    sign?: string;
    signs?: string[];
    force?: boolean;
  };

  const force = body.force === true;
  const dateKey = getDateKey();

  // Determine target signs
  let targets: ZodiacSign[];
  if (typeof body.sign === "string" && VALID_SIGNS.has(body.sign as ZodiacSign)) {
    targets = [body.sign as ZodiacSign];
  } else if (Array.isArray(body.signs)) {
    targets = body.signs.filter((s): s is ZodiacSign => VALID_SIGNS.has(s as ZodiacSign));
  } else {
    targets = [...zodiacSigns];
  }

  if (targets.length === 0) {
    return apiFailure("INVALID_INPUT", "Geçerli burç bulunamadı.", 400);
  }

  const results: Record<string, string> = {};

  // Process in batches of 3 to respect OpenAI rate limits
  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    const batch = targets.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map((sign) => generateSign(sign, functionUrl, serviceKey, dateKey, force)),
    );
    for (const { sign, status } of batchResults) {
      results[sign] = status;
    }
    if (i + BATCH_SIZE < targets.length) {
      await new Promise<void>((resolve) => setTimeout(resolve, BATCH_DELAY_MS));
    }
  }

  const success = Object.values(results).filter((s) => !s.startsWith("error") && s !== "timeout").length;

  return apiSuccess({ date: dateKey, generated: success, total: targets.length, results });
}
