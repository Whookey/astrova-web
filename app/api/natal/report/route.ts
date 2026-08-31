import { describeDbError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { buildNatalChart } from "@/lib/astrology/natal";
import { parseNatalRequest } from "@/lib/astrology/natal-request";
import { emailVerificationEnabled, publicSiteUrl } from "@/lib/config/env";
import { renderNatalChartEmail } from "@/lib/email/natal-report";
import { sendEmail } from "@/lib/email/resend";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Emails a copy of the free natal chart and adds the address to the list.
//
// The visitor already has their chart on screen by the time this runs — the
// browser computed it — so nothing here is on the critical path. That shapes the
// error handling: a failed send must never look like a failed calculation.

export async function POST(request: Request) {
  const limit = await enforceRateLimit({
    request,
    action: "natal_report_email",
    max: 8,
    windowSeconds: 15 * 60,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok fazla deneme yaptın. Birazdan tekrar dene.", 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiFailure("INVALID_BODY", "İstek okunamadı.", 400);
  }

  const parsed = parseNatalRequest(body);
  if (!parsed.ok) {
    return apiFailure("INVALID_INPUT", parsed.message, 400);
  }

  const input = parsed.value;
  const chart = buildNatalChart({
    year: input.year,
    month: input.month,
    day: input.day,
    hour: input.hour,
    minute: input.minute,
    latitude: input.city.latitude,
    longitude: input.city.longitude,
    hasBirthTime: input.hasBirthTime,
  });

  // Store the address first. The list is the asset; the mail is a courtesy, and
  // if Resend is down we still want the subscriber.
  const admin = createAdminSupabaseClient();
  if (admin) {
    const { error } = await admin.from("newsletter_subscribers").upsert(
      {
        email: input.email,
        source: "natal",
        zodiac_sign: chart.planets[0].sign,
      },
      { onConflict: "email", ignoreDuplicates: true },
    );
    if (error) {
      console.error("natal report subscriber upsert failed", {
        scope: "api_natal_report",
        error: describeDbError(error, "20260816_newsletter.sql"),
      });
    }
  }

  // Adres artik istege bagli oldugu icin bos gelebiliyor. Bu uc yalnizca
  // haritayi e-postayla gonderiyor; gonderecek adres yoksa yapacak bir sey de
  // yok. Hata degil: harita ekranda zaten duruyor.
  if (!input.email) {
    return apiSuccess({ delivered: false, reason: "email_missing" });
  }

  if (!emailVerificationEnabled) {
    // No mail provider configured. The chart is on screen regardless, so this
    // is reported as a partial success rather than an error.
    return apiSuccess({ delivered: false, reason: "email_not_configured" });
  }

  const { html, text } = renderNatalChartEmail({
    chart,
    birthLabel: input.birthLabel,
    cityName: input.city.name,
    siteUrl: publicSiteUrl,
  });

  const sent = await sendEmail({
    to: input.email,
    subject: `Doğum haritan — ${input.birthLabel}`,
    html,
    text,
  });

  return apiSuccess({ delivered: sent.ok, reason: sent.ok ? null : sent.reason });
}
