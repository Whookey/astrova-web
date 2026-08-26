import { NextResponse } from "next/server";
import { apiSuccess } from "@/lib/api/response";
import { claimPaidOrder } from "@/lib/orders/claim";
import {
  publicSiteUrl,
  shopierApiSecret,
  shopierWebhookToken,
} from "@/lib/config/env";
import {
  isSuccessfulPayment,
  parseShopierCallback,
  parseShopierOrderEvent,
  readWebhookHeaders,
  verifyShopierSignature,
  verifyShopierWebhookSignature,
} from "@/lib/payments/shopier";

// Shopier's payment notification — the moment an order becomes real.
//
// Everything downstream already exists and is automatic: marking a row paid is
// what causes the report to be written, rendered and emailed. Before this route
// that transition was a human clicking a button against Shopier's dashboard, so
// a customer who paid at 3am waited until someone woke up.
//
// Shopier has two notification mechanisms and a seller cannot always tell from
// their own panel which one they have — the hosted-checkout form callback, and
// the App Store webhook. Both land here and are told apart by what arrives: a
// webhook carries Shopier-Signature and expects a fast 200, while the form
// callback is posted by the buyer's own browser and expects somewhere to land.
// Supporting one and not the other would mean silent failure for half the
// possible setups, and that failure looks identical to "nobody bought anything".
//
// Neither path trusts its input. Without a valid signature the notification is
// a stranger claiming they paid, and this URL would be a free-report coupon.

export const dynamic = "force-dynamic";

const SCOPE = "api_natal_callback";

function redirectTo(path: string) {
  const base = publicSiteUrl.replace(/\/+$/, "");
  return NextResponse.redirect(`${base}${path}`, { status: 303 });
}

export async function POST(request: Request) {
  // The body is read as text once: a signature covers the exact bytes sent, so
  // re-serialising parsed JSON would change them and every check would fail.
  const rawBody = await request.text().catch(() => "");
  const webhook = readWebhookHeaders(request);

  // ── Path 1: App Store webhook ───────────────────────────────────────────
  // Server to server. Answers JSON, and 200 on anything it has decided about,
  // because a non-2xx tells Shopier to retry and retrying will not change an
  // event we deliberately ignored.
  if (webhook.signature) {
    if (!verifyShopierWebhookSignature(rawBody, webhook, shopierWebhookToken)) {
      console.warn("shopier webhook signature rejected", {
        scope: "api_natal_callback",
        event: webhook.event,
        webhookId: webhook.webhookId,
      });
      return apiSuccess({ ignored: "invalid_signature" }, 401);
    }

    let payload: unknown = null;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return apiSuccess({ ignored: "unreadable_payload" });
    }

    const event = parseShopierOrderEvent(payload);
    if (!event) return apiSuccess({ ignored: "not_an_order" });
    if (!event.paid) return apiSuccess({ ignored: "not_paid" });

    const outcome = await claimPaidOrder({
      referenceCode: event.referenceCode,
      email: event.email,
      paymentRef: event.orderId,
      requestUrl: request.url,
      scope: SCOPE,
    });

    // 503 on an infrastructure failure is the one case worth a retry: the
    // payment is real and the next delivery attempt may find the database up.
    return outcome === "unavailable"
      ? apiSuccess({ outcome }, 503)
      : apiSuccess({ outcome });
  }

  // ── Path 2: hosted checkout callback ────────────────────────────────────
  // Posted by the buyer's own browser, so the answer is a page rather than JSON.
  if (!shopierApiSecret) {
    console.error("shopier callback rejected: no secret configured", {
      scope: "api_natal_callback",
    });
    return redirectTo("/siparis-tamam?durum=yapilandirilmadi");
  }

  const params = new URLSearchParams(rawBody);
  const callback = parseShopierCallback(params);

  if (!verifyShopierSignature(callback, shopierApiSecret)) {
    // Deliberately terse. A caller probing this endpoint learns only that it
    // said no, never which part of their forgery was wrong.
    console.warn("shopier callback signature rejected", {
      scope: "api_natal_callback",
      orderRef: callback.platformOrderId.slice(0, 12),
    });
    return redirectTo("/siparis-tamam?durum=dogrulanamadi");
  }

  if (!isSuccessfulPayment(callback.status)) {
    return redirectTo("/siparis-tamam?durum=basarisiz");
  }

  const outcome = await claimPaidOrder({
    referenceCode: callback.platformOrderId || null,
    email: callback.email,
    paymentRef: callback.paymentId,
    requestUrl: request.url,
    scope: SCOPE,
  });

  const durum =
    outcome === "unmatched"
      ? "eslesmedi"
      : outcome === "unavailable"
        ? "beklemede"
        : "tamam";

  // Siparis numarasi alicinin URL'sine yaziliyor ki tesekkur sayfasi bekleyisi
  // canli gosterebilsin. Numara tek basina raporu acmaz -- durum ucu yalnizca
  // durum dondurur, rapor baglantisi dogum tarihini de isteyen /raporumu-bul'da.
  const kod = /^AST-[A-Z0-9]{6}$/.test(callback.platformOrderId ?? "")
    ? `&kod=${encodeURIComponent(callback.platformOrderId)}`
    : "";

  return redirectTo(`/siparis-tamam?durum=${durum}${kod}`);
}

// Shopier sends the buyer back with a GET in some configurations. There is no
// signature on that request, so it proves nothing and changes nothing — it only
// shows the page.
export async function GET() {
  return redirectTo("/siparis-tamam");
}
