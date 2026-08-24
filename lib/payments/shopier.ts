import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

// Verification for Shopier's payment notification.
//
// Checkout is hosted: the buyer leaves for Shopier's product page and pays
// there, so nothing in our own code can observe that a payment happened. The
// callback Shopier POSTs afterwards is the only evidence, which makes its
// signature the single thing standing between a real payment and anyone who
// finds the callback URL and posts a form to it.
//
// Shopier signs with the API secret from the seller panel:
//
//   signature = base64( HMAC-SHA256( random_nr + platform_order_id, secret ) )
//
// Concatenation is of the raw strings, in that order, with no separator — a
// separator would change the digest and every notification would be rejected.
//
// The field names below are written defensively. Shopier has shipped more than
// one spelling across module versions (`platform_order_id` vs `platformOrderId`,
// `random_nr` vs `randomNr`), and a rejected notification means a customer paid
// and got nothing. Reading whichever arrived costs nothing; guessing wrong
// costs an order.

export type ShopierCallback = {
  platformOrderId: string;
  randomNumber: string;
  signature: string;
  status: string;
  paymentId: string;
  installment: string;
  email: string;
  /** Present in some module versions; part of the signed string when it is. */
  totalOrderValue: string;
  currency: string;
};

/** Reads one logical field, accepting any of the spellings Shopier has used. */
function pick(params: URLSearchParams, ...names: string[]): string {
  for (const name of names) {
    const value = params.get(name);
    if (value !== null && value.trim().length > 0) return value.trim();
  }
  return "";
}

export function parseShopierCallback(params: URLSearchParams): ShopierCallback {
  return {
    platformOrderId: pick(params, "platform_order_id", "platformOrderId"),
    randomNumber: pick(params, "random_nr", "randomNr", "random_number"),
    signature: pick(params, "signature"),
    status: pick(params, "status").toLowerCase(),
    paymentId: pick(params, "payment_id", "paymentId"),
    installment: pick(params, "installment"),
    email: pick(params, "email", "buyer_email", "buyerEmail").toLowerCase(),
    totalOrderValue: pick(params, "total_order_value", "totalOrderValue"),
    currency: pick(params, "currency"),
  };
}

/**
 * True when the notification really came from Shopier.
 *
 * Two constructions are accepted, because Shopier's own integrations disagree
 * about which one the notification uses: `random_nr + platform_order_id` is the
 * documented and most widespread form, while several shipped modules append
 * `total_order_value + currency` — the same string the outgoing payment form is
 * signed with. A seller cannot tell from their panel which one their shop will
 * send, and picking wrong means every real payment is rejected as a forgery.
 *
 * Accepting both does not weaken anything. Without the secret an attacker
 * cannot produce a valid digest for either string; the check only stops
 * requiring us to guess right the first time. The second form is skipped
 * entirely when the notification carried no amount, so it never degenerates
 * into hashing the same string twice.
 *
 * Compared in constant time. A plain === on a signature leaks it a byte at a
 * time to anyone willing to measure response latency across many attempts, and
 * a leaked signature check is the same as no signature check.
 */
export function verifyShopierSignature(
  callback: Pick<
    ShopierCallback,
    "platformOrderId" | "randomNumber" | "signature" | "totalOrderValue" | "currency"
  >,
  secret: string,
): boolean {
  if (!secret) return false;
  if (!callback.signature || !callback.randomNumber || !callback.platformOrderId) {
    return false;
  }

  const base = `${callback.randomNumber}${callback.platformOrderId}`;
  const candidates = [base];
  if (callback.totalOrderValue) {
    candidates.push(`${base}${callback.totalOrderValue}${callback.currency}`);
  }

  // Shopier url-encodes the signature; `+` survives form decoding as a space in
  // some paths, so it is put back before comparing.
  const provided = Buffer.from(callback.signature.replace(/ /g, "+"), "utf8");

  for (const candidate of candidates) {
    const expected = Buffer.from(
      createHmac("sha256", secret).update(candidate).digest("base64"),
      "utf8",
    );
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return true;
    }
  }

  return false;
}

/** Shopier reports success under a couple of spellings depending on module version. */
export function isSuccessfulPayment(status: string): boolean {
  return status === "success" || status === "1" || status === "true";
}

// ---------------------------------------------------------------------------
// Shopier App webhooks
//
// A second, unrelated mechanism with the same job. The block above handles the
// classic hosted-checkout callback, where the buyer's own browser posts a form
// back. This one handles Shopier's App Store webhooks: server to server, JSON
// body, signed with an app's webhook token rather than the API secret.
//
// Which one a seller gets depends on how they integrated, and a seller reading
// their own panel cannot always tell. So both are accepted and the route picks
// by looking at what actually arrived.
//
// Documented contract (developer.shopier.com):
//   - POST, application/json, must answer 200 within 5 seconds
//   - Shopier-Event      order.created | order.fulfilled | refund.* | product.*
//   - Shopier-Signature  HS256 over the payload, using the app's webhook token
//   - Shopier-Timestamp  unix seconds
//   - Shopier-Webhook-Id unique per delivery
// ---------------------------------------------------------------------------

export type ShopierWebhookHeaders = {
  event: string;
  signature: string;
  timestamp: string;
  webhookId: string;
};

export function readWebhookHeaders(request: Request): ShopierWebhookHeaders {
  const get = (name: string) => request.headers.get(name)?.trim() ?? "";
  return {
    event: get("shopier-event"),
    signature: get("shopier-signature"),
    timestamp: get("shopier-timestamp"),
    webhookId: get("shopier-webhook-id"),
  };
}

/**
 * True when the webhook really came from Shopier.
 *
 * Shopier documents the algorithm (HS256 over the payload with the webhook
 * token) but not the exact string that goes into it, and the answer differs
 * between providers who all describe it this way: some sign the raw body alone,
 * others prefix the timestamp to stop a captured payload being replayed later.
 *
 * Guessing one and shipping it would mean either rejecting every genuine
 * payment or, worse, silently falling back to trusting unsigned input. So every
 * plausible construction is computed and the signature has to match one of
 * them. This does not weaken the check: an attacker without the token cannot
 * produce a valid digest for any of these strings. It only means we do not have
 * to be right about which one on the first try.
 */
export function verifyShopierWebhookSignature(
  rawBody: string,
  headers: Pick<ShopierWebhookHeaders, "signature" | "timestamp" | "webhookId">,
  token: string,
): boolean {
  if (!token || !headers.signature) return false;

  const { timestamp, webhookId } = headers;
  const candidates = [
    rawBody,
    `${timestamp}${rawBody}`,
    `${timestamp}.${rawBody}`,
    `${webhookId}${timestamp}${rawBody}`,
  ];

  const provided = headers.signature.replace(/^sha256=/i, "").replace(/ /g, "+");

  for (const candidate of candidates) {
    const digest = createHmac("sha256", token).update(candidate, "utf8").digest();
    // Both encodings are in use across providers and the header does not say
    // which; checking each costs one comparison.
    for (const expected of [digest.toString("base64"), digest.toString("hex")]) {
      const a = Buffer.from(provided, "utf8");
      const b = Buffer.from(expected, "utf8");
      if (a.length === b.length && timingSafeEqual(a, b)) return true;
    }
  }

  return false;
}

export type ShopierOrderEvent = {
  orderId: string;
  paid: boolean;
  email: string;
  /** Reference code recovered from the buyer's order note, when they pasted it. */
  referenceCode: string | null;
  total: number | null;
  currency: string;
};

// The buyer types this into Shopier's order-note field, so it arrives with
// whatever spacing and casing they used, possibly inside a sentence.
const REFERENCE_PATTERN = /AST-[ABCDEFGHJKLMNPQRTUVWXYZ2346789]{6}/i;

export function parseShopierOrderEvent(payload: unknown): ShopierOrderEvent | null {
  if (typeof payload !== "object" || payload === null) return null;

  // Shopier wraps the resource in some deliveries and sends it bare in others.
  const root = payload as Record<string, unknown>;
  const order = (
    typeof root.data === "object" && root.data !== null
      ? (root.data as Record<string, unknown>)
      : root
  ) as Record<string, unknown>;

  const orderId = String(order.id ?? "").trim();
  if (!orderId) return null;

  const shipping = (order.shippingInfo ?? {}) as Record<string, unknown>;
  const totals = (order.totals ?? {}) as Record<string, unknown>;

  const note = String(order.note ?? "");
  const match = REFERENCE_PATTERN.exec(note);

  const total = Number(totals.total);

  return {
    orderId,
    paid: String(order.paymentStatus ?? "").toLowerCase() === "paid",
    email: String(shipping.email ?? "").trim().toLowerCase(),
    referenceCode: match ? match[0].toUpperCase() : null,
    total: Number.isFinite(total) ? total : null,
    currency: String(order.currency ?? "TRY").toUpperCase(),
  };
}

// ---------------------------------------------------------------------------
// Shopier Payment API — starting checkout
//
// The two blocks above answer "was this paid?". This one answers "how does the
// buyer get there", and the choice between the two ways of doing that decides
// whether the answer above can ever be trusted.
//
// A plain product link (shopier.com/<shop>/<id>) is one URL for every buyer.
// Nothing on it identifies who is paying for what, so the notification that
// comes back carries Shopier's own order id and an email address — and matching
// that to a chart means guessing: newest pending order for that address. Two
// orders from one household, or one person buying twice, and the wrong chart
// gets written.
//
// The Payment API posts a signed form instead. `platform_order_id` is *our*
// reference code, and Shopier echoes it back verbatim in the notification. The
// join stops being a guess and becomes an equality.
//
// Documented contract (shopier.com, seller panel → API):
//   POST https://www.shopier.com/ShowProduct/api_pay4.php
//   signature = base64( HMAC-SHA256( random_nr + platform_order_id
//                                    + total_order_value + currency, secret ) )
//
// Note this is NOT the same string the notification is signed with — that one
// covers random_nr + platform_order_id only. Two different constructions with
// the same key, and swapping them silently breaks checkout.
// ---------------------------------------------------------------------------

export const SHOPIER_PAYMENT_ENDPOINT = "https://www.shopier.com/ShowProduct/api_pay4.php";

/** Shopier takes currency as an index, not a code. */
const CURRENCY_INDEX: Record<string, string> = { TRY: "0", TL: "0", USD: "1", EUR: "2" };

/** 0 = physical, 1 = downloadable, 2 = default. A PDF is downloadable. */
const PRODUCT_TYPE_DOWNLOADABLE = "1";

export type ShopierCheckoutInput = {
  apiKey: string;
  apiSecret: string;
  websiteIndex: string;
  /** Our reference code — comes back untouched in the notification. */
  platformOrderId: string;
  productName: string;
  /** Major units, e.g. 249.99. */
  amount: number;
  currency: string;
  buyerName: string;
  buyerSurname: string;
  buyerEmail: string;
  buyerPhone: string;
  /**
   * Where Shopier sends the buyer after payment.
   *
   * Normally configured in the seller panel. Sending it with the form as well
   * means the integration does not depend on a setting nobody can see from the
   * code, and the two cannot drift apart. It is not part of the signed string,
   * so including it does not change the digest.
   */
  callbackUrl?: string;
};

export type ShopierCheckoutForm = {
  action: string;
  fields: Record<string, string>;
};

// A PDF is emailed, so these stand in for an address that does not exist.
// Values match the Shopier integration already taking payments in this
// workspace (Karlılık Analizi) rather than being invented here: Shopier
// validates these fields, and "known to be accepted" beats "looks right".
const DIGITAL_DELIVERY_LABEL = "Dijital ürün";
const DIGITAL_DELIVERY_CITY = "İstanbul";
const DIGITAL_DELIVERY_COUNTRY = "Turkey";
const DIGITAL_DELIVERY_POSTCODE = "34000";

/**
 * Builds the signed form that starts a Shopier checkout.
 *
 * The amount is formatted once, into a string, and that exact string is both
 * signed and posted. Formatting it twice — once for the digest, once for the
 * field — is the classic way to produce a signature that is correct for a
 * number nobody sent: `249.9` and `249.90` are the same value and different
 * bytes, and Shopier hashes bytes.
 */
export function buildShopierCheckout(input: ShopierCheckoutInput): ShopierCheckoutForm {
  const randomNumber = String(randomInt(100000, 1000000));
  const currency = CURRENCY_INDEX[input.currency.toUpperCase()] ?? "0";
  const totalOrderValue = input.amount.toFixed(2);

  const signature = createHmac("sha256", input.apiSecret)
    .update(`${randomNumber}${input.platformOrderId}${totalOrderValue}${currency}`)
    .digest("base64");

  return {
    action: SHOPIER_PAYMENT_ENDPOINT,
    fields: {
      ...(input.callbackUrl ? { callback: input.callbackUrl } : {}),
      API_key: input.apiKey,
      website_index: input.websiteIndex,
      platform_order_id: input.platformOrderId,
      product_name: input.productName,
      product_type: PRODUCT_TYPE_DOWNLOADABLE,

      buyer_name: input.buyerName,
      buyer_surname: input.buyerSurname,
      buyer_email: input.buyerEmail,
      buyer_phone: input.buyerPhone,
      // Shopier reads this as a fraud signal: an account created minutes before
      // a purchase is worth more scrutiny than a two-year-old one. There are no
      // accounts here — buying needs no login — so 0 is the honest answer.
      buyer_account_age: "0",
      // Shopier expects an identity-number-shaped value here and does not
      // validate it for a digital order. The reference code is used rather
      // than asking a buyer for a national id we have no reason to hold.
      buyer_id_nr: input.platformOrderId.slice(-11),

      // A PDF is emailed; there is nothing to ship. The fields are still
      // required, so they say what is true rather than inventing an address.
      billing_address: DIGITAL_DELIVERY_LABEL,
      billing_city: DIGITAL_DELIVERY_CITY,
      billing_country: DIGITAL_DELIVERY_COUNTRY,
      billing_postcode: DIGITAL_DELIVERY_POSTCODE,
      shipping_address: DIGITAL_DELIVERY_LABEL,
      shipping_city: DIGITAL_DELIVERY_CITY,
      shipping_country: DIGITAL_DELIVERY_COUNTRY,
      shipping_postcode: DIGITAL_DELIVERY_POSTCODE,

      total_order_value: totalOrderValue,
      currency,
      platform: "0",
      is_in_frame: "0",
      current_language: "0",
      modul_version: "1.0.4",
      random_nr: randomNumber,
      signature,
    },
  };
}

/**
 * Splits a free-typed full name into the two fields Shopier asks for.
 *
 * "Ayşe" alone is a name with no surname, and sending an empty `buyer_surname`
 * fails Shopier's own validation — so the given name is repeated rather than
 * leaving the field blank. The buyer can correct both on Shopier's page.
 */
export function splitFullName(fullName: string): { name: string; surname: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { name: "", surname: "" };
  if (parts.length === 1) return { name: parts[0], surname: parts[0] };
  return { name: parts.slice(0, -1).join(" "), surname: parts[parts.length - 1] };
}
