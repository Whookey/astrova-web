import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { emailVerificationEnabled } from "@/lib/config/env";
import { renderWelcomeEmail, sendEmail } from "@/lib/email/resend";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Newsletter signup.
//
// Answers identically whether or not the address is already on the list — the
// same reasoning as the password-reset endpoint, otherwise anyone can test
// whether a given address subscribed.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_SOURCES = new Set(["natal", "daily", "home", "compatibility", "unknown"]);

export async function POST(request: Request) {
  const limit = await enforceRateLimit({
    request,
    action: "newsletter_subscribe",
    max: 10,
    windowSeconds: 10 * 60,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok fazla deneme yaptın. Birazdan tekrar dene.", 429);
  }

  let email = "";
  let source = "unknown";
  let zodiacSign: string | null = null;

  try {
    const body = (await request.json()) as {
      email?: string;
      source?: string;
      zodiacSign?: string;
    };
    email = String(body.email ?? "").trim().toLowerCase();
    const requested = String(body.source ?? "unknown");
    source = ALLOWED_SOURCES.has(requested) ? requested : "unknown";
    zodiacSign = body.zodiacSign ? String(body.zodiacSign).slice(0, 20) : null;
  } catch {
    return apiFailure("INVALID_BODY", "İstek okunamadı.", 400);
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return apiFailure("INVALID_EMAIL", "Geçerli bir e-posta adresi gir.", 400);
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const { error } = await admin
    .from("newsletter_subscribers")
    .upsert({ email, source, zodiac_sign: zodiacSign }, { onConflict: "email", ignoreDuplicates: true });

  if (error) {
    // 42P01 = relation does not exist. Almost always means the newsletter
    // migration has not been applied to this project yet, so say so plainly in
    // the log instead of leaving someone to decode a Postgres code.
    const missingTable = error.code === "42P01";
    console.error("newsletter signup failed", {
      scope: "api_subscribe",
      error: missingTable
        ? "newsletter_subscribers tablosu yok — 20260816_newsletter.sql migration'ı çalıştırın"
        : error.message,
    });
    return apiFailure("SIGNUP_FAILED", "Kayıt tamamlanamadı. Birazdan tekrar dene.", 503);
  }

  // Welcome mail is best-effort: the address is already stored, so a mail
  // failure must not tell the visitor their signup did not work.
  if (emailVerificationEnabled) {
    const { html, text } = renderWelcomeEmail();
    void sendEmail({
      to: email,
      subject: "Astrova — listeye katıldın",
      html,
      text,
    }).catch(() => {});
  }

  return apiSuccess({ subscribed: true });
}
