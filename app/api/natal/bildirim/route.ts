import {
  OSB_SIGNATURE_FORMATS,
  decodeOsbPayload,
  parseOsbOrder,
  verifyOsbSignatureFormat,
} from "@/lib/payments/shopier-osb";
import { claimPaidOrder } from "@/lib/orders/claim";
import {
  productForShopierIds,
  shopierKnownProductIds,
  shopierOsbPassword,
  shopierOsbUsername,
} from "@/lib/config/env";

// Shopier Otomatik Sipariş Bildirimi (OSB).
//
// The buyer pays on Shopier's own product page; Shopier tells us here, server
// to server, and this route turns that into a written and delivered report.
// Nothing about it depends on the buyer coming back to the site — which is the
// whole reason it is the primary door rather than the fallback.
//
// Register the address in the seller panel under
// Ek Özellikler → Sipariş Bildirimi, with the same username and password that
// are set as SHOPIER_OSB_KULLANICI and SHOPIER_OSB_SIFRE here. Those two are
// not issued by Shopier: they are a shared secret the seller invents, which is
// what makes this route usable on an account that has no payment API key.
//
// Response contract: Shopier reads the literal body, not the status code, and
// expects the word "success". Anything else it treats as a failed delivery and
// retries — used deliberately below, so a notification that arrived while the
// database was unreachable comes back rather than being lost.

export const dynamic = "force-dynamic";

/** Shopier reads the body, so every answer is plain text. */
function reply(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

const SCOPE = "api_natal_bildirim";

export async function POST(request: Request) {
  if (!shopierOsbUsername || !shopierOsbPassword) {
    // Not configured is not the same as rejected, and saying so plainly is what
    // makes a silent no-sales week diagnosable.
    console.error("OSB not configured", {
      scope: SCOPE,
      hint: "SHOPIER_OSB_KULLANICI ve SHOPIER_OSB_SIFRE tanımlanmalı",
    });
    return reply("bildirim ayarlanmadı", 503);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply("gövde okunamadı", 400);
  }

  const res = String(form.get("res") ?? "").trim();
  const hash = String(form.get("hash") ?? "").trim();

  if (!res || !hash) {
    console.warn("OSB missing field", { scope: SCOPE, missing: res ? "hash" : "res" });
    return reply("eksik alan", 400);
  }

  // Without a valid signature this is a stranger claiming someone paid, and the
  // URL would be a free-report coupon.
  const format = verifyOsbSignatureFormat(shopierOsbUsername, shopierOsbPassword, res, hash);
  if (format < 0) {
    // Deliberately terse: a caller probing this endpoint learns only that it
    // said no, never which part of their forgery was wrong.
    console.warn("OSB signature rejected", { scope: SCOPE });
    return reply("imza doğrulanamadı", 401);
  }

  const payload = decodeOsbPayload(res);
  const order = payload ? parseOsbOrder(payload) : null;
  if (!order) {
    console.error("OSB payload unreadable", { scope: SCOPE });
    return reply("gövde çözülemedi", 400);
  }

  // The product id is logged even when no filter is set, because Shopier's own
  // id for the product is only knowable by seeing one — and the filter cannot
  // be configured correctly until it is.
  console.info("OSB notification", {
    scope: SCOPE,
    signatureFormat: OSB_SIGNATURE_FORMATS[format],
    orderId: order.orderId,
    isTest: order.isTest,
    amount: order.amount,
    currency: order.currency,
    products: order.productIds.join(",") || "none",
    referenceCode: order.referenceCode,
    hasEmail: Boolean(order.email),
  });

  // The panel's "send test notification" button. Reaching this line is the
  // whole point of it — the address, the username and the password are all
  // proven correct. No mail is sent because the address in a test payload is
  // not a real buyer's.
  if (order.isTest) {
    console.info("OSB test notification verified — setup works", { scope: SCOPE });
    return reply("success");
  }

  if (!order.orderId) {
    console.error("OSB order id missing", { scope: SCOPE });
    return reply("sipariş numarası okunamadı", 400);
  }

  // A shop that lists more than one product would otherwise deliver a report to
  // whoever bought anything at all. Artık iki ürün var, yani filtre bir listeye
  // karşı çalışıyor ve aynı okuma hangi ürünün satıldığını da söylüyor.
  const product = productForShopierIds(order.productIds);
  if (shopierKnownProductIds.length > 0 && product === null) {
    console.info("OSB different product, skipped", {
      scope: SCOPE,
      orderId: order.orderId,
      products: order.productIds.join(","),
    });
    return reply("success");
  }

  const outcome = await claimPaidOrder({
    referenceCode: order.referenceCode,
    email: order.email,
    paymentRef: order.orderId,
    product,
    requestUrl: request.url,
    scope: SCOPE,
  });

  // A retry is worth asking for in exactly one case: the payment is real and
  // the failure was infrastructure, so the next delivery may find things up.
  //
  // "unmatched" is not that case. The pending row is written before checkout,
  // so if it could not be found now it will not appear on a retry either — the
  // buyer paid from a different address and no reference code travelled. That
  // needs a person, not another POST, and it has already been logged as an
  // error. Answering "success" stops Shopier retrying a notification that can
  // never succeed while leaving the money and the order both recorded.
  if (outcome === "unavailable") {
    return reply("kayıt tamamlanamadı", 503);
  }

  return reply("success");
}

// Shopier only ever POSTs here. A GET is someone checking the address by hand,
// and the useful answer is whether it is switched on.
export function GET() {
  return reply(shopierOsbUsername && shopierOsbPassword ? "hazır" : "bildirim ayarlanmadı");
}
