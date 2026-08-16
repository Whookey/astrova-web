import { randomInt } from "node:crypto";
import { describeDbError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { buildNatalChart } from "@/lib/astrology/natal";
import { parseNatalRequest } from "@/lib/astrology/natal-request";
import {
  emailVerificationEnabled,
  natalReportCheckoutUrl,
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  orderNotifyEmail,
} from "@/lib/config/env";
import { signNameTr } from "@/lib/content/astro-basics";
import { renderOrderNotificationEmail } from "@/lib/email/natal-report";
import { sendEmail } from "@/lib/email/resend";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Records an intent to buy the detailed report and hands back a reference code.
//
// Checkout itself happens on the provider's site. What the provider cannot tell
// us is whose chart was bought — its notification carries an amount and an
// address — so the birth data is stored here first and the buyer carries the
// code across. That code is the join key between a payment and a chart.
//
// The row is written before payment deliberately: pending rows that never
// become paid are abandoned checkouts, and that number is the difference
// between "nobody wants this" and "the checkout is broken".

// No 0/O/1/I/5/S: the code gets read aloud and retyped.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRTUVWXYZ2346789";

function generateReferenceCode() {
  let body = "";
  for (let i = 0; i < 6; i += 1) {
    body += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `AST-${body}`;
}

export async function POST(request: Request) {
  const limit = await enforceRateLimit({
    request,
    action: "natal_report_order",
    max: 6,
    windowSeconds: 15 * 60,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok fazla deneme yaptın. Birazdan tekrar dene.", 429);
  }

  if (!natalReportEnabled) {
    return apiFailure("NOT_FOR_SALE", "Detaylı rapor şu anda satışta değil.", 503);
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

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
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

  const sunSign = signNameTr[chart.planets[0].sign];
  const moonSign = signNameTr[chart.planets[1].sign];
  const risingSign = input.hasBirthTime ? signNameTr[chart.ascendant.sign] : null;

  // Retry on the unique constraint rather than trusting 30^6 to never collide.
  let referenceCode = "";
  let inserted = false;

  for (let attempt = 0; attempt < 5 && !inserted; attempt += 1) {
    referenceCode = generateReferenceCode();
    const { error } = await admin.from("natal_orders").insert({
      reference_code: referenceCode,
      email: input.email,
      birth_date: input.birthDate,
      birth_time: input.birthTime,
      birth_city: input.city.name,
      has_birth_time: input.hasBirthTime,
      sun_sign: sunSign,
      moon_sign: moonSign,
      rising_sign: risingSign,
      amount: Number(natalReportPrice) || null,
      currency: natalReportCurrency,
    });

    if (!error) {
      inserted = true;
      break;
    }

    // 23505 = unique violation on reference_code; anything else is fatal.
    if (error.code !== "23505") {
      console.error("natal order insert failed", {
        scope: "api_natal_order",
        error: describeDbError(error, "20260817_natal_orders.sql"),
      });
      return apiFailure("ORDER_FAILED", "Sipariş kaydı oluşturulamadı. Birazdan tekrar dene.", 503);
    }
  }

  if (!inserted) {
    return apiFailure("ORDER_FAILED", "Sipariş kaydı oluşturulamadı. Birazdan tekrar dene.", 503);
  }

  // Best-effort: the order is already stored, so a failed notification must not
  // fail the request and strand the buyer before checkout.
  if (emailVerificationEnabled && orderNotifyEmail) {
    const { html, text } = renderOrderNotificationEmail({
      referenceCode,
      email: input.email,
      birthLabel: input.birthLabel,
      cityName: input.city.name,
      hasBirthTime: input.hasBirthTime,
      sunSign,
      moonSign,
      risingSign,
    });
    void sendEmail({
      to: orderNotifyEmail,
      subject: `Yeni rapor siparişi — ${referenceCode}`,
      html,
      text,
    }).catch(() => {});
  }

  // The code travels as a query parameter so providers that echo custom fields
  // back (Gumroad, Lemon Squeezy) match it automatically; the UI also shows it
  // for providers that do not, where the buyer pastes it into the order note.
  const checkout = new URL(natalReportCheckoutUrl);
  checkout.searchParams.set("ref", referenceCode);

  return apiSuccess({
    referenceCode,
    checkoutUrl: checkout.toString(),
  });
}
