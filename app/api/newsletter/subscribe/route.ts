import { apiFailure, apiSuccess } from "@/lib/api/response";
import { newsletterApiKey, newsletterWebhookUrl } from "@/lib/config/env";
import { zodiacSigns } from "@/lib/domain/astrova";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit, rateLimitedResponse } from "@/lib/security/rate-limit";

type Payload = {
  email?: string;
  language?: string;
  zodiacSign?: string | null;
  consent?: boolean;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  // 5 subscribe attempts per IP per hour — newsletter endpoints are a common
  // spam target (mass-add other people's emails to wear down deliverability).
  const supabaseForLimit = await createServerSupabaseClient();
  const limit = await enforceRateLimit({
    request,
    action: "newsletter_subscribe",
    max: 5,
    windowSeconds: 60 * 60,
    supabase: supabaseForLimit,
    userId: null,
  });
  if (!limit.ok) {
    return rateLimitedResponse(limit.retryAfterSeconds);
  }

  const body = (await request.json().catch(() => null)) as Payload | null;
  const email = String(body?.email ?? "").trim().toLowerCase();
  const language = String(body?.language ?? "").trim().toLowerCase();
  const zodiacSign = String(body?.zodiacSign ?? "").trim().toLowerCase();
  const consent = Boolean(body?.consent);

  if (!emailRegex.test(email)) {
    return apiFailure("INVALID_EMAIL", "Geçerli bir e-posta adresi gir.", 400);
  }

  if (!["tr", "en"].includes(language)) {
    return apiFailure("INVALID_LANGUAGE", "Dil bilgisi eksik görünüyor.", 400);
  }

  if (zodiacSign && !zodiacSigns.includes(zodiacSign as (typeof zodiacSigns)[number])) {
    return apiFailure("INVALID_ZODIAC", "Burç bilgisi geçersiz.", 400);
  }

  if (!consent) {
    return apiFailure("CONSENT_REQUIRED", "Devam etmek için onay vermelisin.", 400);
  }

  if (!newsletterWebhookUrl) {
    return apiFailure(
      "NEWSLETTER_NOT_CONFIGURED",
      "Bülten kaydı şu anda aktif değil. Lütfen daha sonra tekrar dene.",
      503,
    );
  }

  try {
    const response = await fetch(newsletterWebhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(newsletterApiKey ? { Authorization: `Bearer ${newsletterApiKey}` } : {}),
      },
      body: JSON.stringify({
        email,
        language,
        zodiac_sign: zodiacSign || null,
        consent_at: new Date().toISOString(),
        source: "astrova_public_web",
      }),
    });

    if (!response.ok) {
      throw new Error(`newsletter_webhook_failed_${response.status}`);
    }

    return apiSuccess({
      accepted: true,
      message: "Kaydın alındı. Yeni rehberler yayınlandığında haber vereceğiz.",
    });
  } catch (error) {
    console.error("newsletter subscribe failed", {
      scope: "api_newsletter_subscribe",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure(
      "NEWSLETTER_SUBSCRIBE_FAILED",
      "Bülten kaydı alınamadı. Birazdan tekrar deneyebilirsin.",
      500,
    );
  }
}
