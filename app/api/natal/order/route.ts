import { randomInt } from "node:crypto";
import { describeDbError, isMissingColumnError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { buildNatalChart } from "@/lib/astrology/natal";
import { parseNatalRequest } from "@/lib/astrology/natal-request";
import {
  emailVerificationEnabled,
  natalReportCheckoutUrl,
  natalReportCurrency,
  natalReportEnabled,
  natalReportPriceAmount,
  orderNotifyEmail,
  shopierApiKey,
  shopierApiSecret,
  shopierCallbackUrl,
  shopierPaymentApiEnabled,
  shopierWebsiteIndex,
} from "@/lib/config/env";
import { signNameTr } from "@/lib/content/astro-basics";
import { renderOrderNotificationEmail } from "@/lib/email/natal-report";
import { sendEmail } from "@/lib/email/resend";
import { buildShopierCheckout, splitFullName } from "@/lib/payments/shopier";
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

  // An unrecognised city silently becomes İstanbul — the right call for the
  // free chart, where a 400 on a <select> the visitor cannot mistype would be
  // worse than an approximate answer. On a paid order it is not free: the
  // coordinates decide the ascendant, so the buyer would be sold a report for
  // someone else's sky and nothing would say so.
  //
  // The submitted name is still trusted, because refusing the sale over it
  // would turn a stale cached page into lost revenue. But the mismatch is
  // recorded, so a city list that drifts out of step with a deployed client
  // shows up as a log line instead of as quiet refunds.
  const submittedCity = String((body as { cityName?: unknown }).cityName ?? "").trim();
  if (submittedCity && submittedCity !== input.city.name) {
    console.warn("natal order: city name did not resolve", {
      scope: "api_natal_order",
      submitted: submittedCity,
      usedInstead: input.city.name,
    });
  }

  // Shopier rejects a payment form with no buyer name, so this is required
  // whenever checkout goes through the API. It is not busywork: the report is
  // written about this person and reads wrong when it never says who.
  const rawBody = body as Record<string, unknown>;
  const buyerName = String(rawBody.buyerName ?? "").trim().slice(0, 80);
  const buyerPhone = String(rawBody.buyerPhone ?? "").replace(/[^\d+]/g, "").slice(0, 20);

  if (shopierPaymentApiEnabled && buyerName.length < 2) {
    return apiFailure("INVALID_INPUT", "Adını ve soyadını gir.", 400);
  }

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
  // Dropped when the buyer columns turn out not to exist yet — see below.
  let withBuyerColumns = true;

  for (let attempt = 0; attempt < 6 && !inserted; attempt += 1) {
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
      amount: natalReportPriceAmount,
      currency: natalReportCurrency,
      ...(withBuyerColumns
        ? { buyer_name: buyerName || null, buyer_phone: buyerPhone || null }
        : {}),
    });

    if (!error) {
      inserted = true;
      break;
    }

    // Code deployed ahead of 20260822_natal_order_buyer.sql. Losing the buyer's
    // name is worth strictly less than losing the sale, so the row is written
    // without it and the deploy is not a checkout outage.
    if (withBuyerColumns && isMissingColumnError(error)) {
      console.warn("natal order: buyer columns missing, inserting without them", {
        scope: "api_natal_order",
        hint: "20260822_natal_order_buyer.sql migration'ı çalıştırılmalı",
      });
      withBuyerColumns = false;
      continue;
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

  // ── Where the buyer goes next ───────────────────────────────────────────
  //
  // Preferred: a signed Shopier form carrying our reference code as
  // `platform_order_id`. Shopier returns that code untouched in the payment
  // notification, so the order is found by equality and the right chart is
  // written every time.
  //
  // The form is built here and posted by the browser rather than being followed
  // as a redirect, because the fields are signed as a set — a GET could not
  // carry them without putting the signature in a URL, where it would end up in
  // history, logs and referrer headers.
  if (shopierPaymentApiEnabled && natalReportPriceAmount !== null) {
    const { name, surname } = splitFullName(buyerName);
    const checkout = buildShopierCheckout({
      apiKey: shopierApiKey,
      apiSecret: shopierApiSecret,
      websiteIndex: shopierWebsiteIndex,
      platformOrderId: referenceCode,
      productName: "Astrova — Detaylı Doğum Haritası Raporu (PDF)",
      amount: natalReportPriceAmount,
      currency: natalReportCurrency,
      buyerName: name,
      buyerSurname: surname,
      buyerEmail: input.email,
      buyerPhone: buyerPhone,
      callbackUrl: shopierCallbackUrl,
    });

    return apiSuccess({ referenceCode, checkout });
  }

  // Fallback: the plain product link, used until the API key pair is issued.
  // The code travels as a query parameter so providers that echo custom fields
  // back (Gumroad, Lemon Squeezy) match it automatically.
  //
  // Shopier is not one of them, and its product page has no order-note field
  // either (checked 28.08.2026) — so on this route the code never reaches the
  // payment and matching falls to the buyer's email address. That is why the
  // handoff screen tells them which address to pay with rather than asking them
  // to carry a code they have nowhere to put. The code is still minted and
  // shown: it is the key to /raporumu-bul and the thing they quote in support.
  const checkout = new URL(natalReportCheckoutUrl);
  checkout.searchParams.set("ref", referenceCode);

  return apiSuccess({
    referenceCode,
    checkoutUrl: checkout.toString(),
  });
}
