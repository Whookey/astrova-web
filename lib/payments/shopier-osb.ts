import { createHmac, timingSafeEqual } from "node:crypto";

// Shopier "Otomatik Sipariş Bildirimi" (OSB) — server-to-server order notice.
//
// This is the door that needs no key. The Payment API and the App Store webhook
// both depend on credentials Shopier issues, and neither is visible in every
// seller panel — the payment API key in particular is missing from most new
// accounts, which is enough to block selling entirely. OSB is configured by the
// seller instead: you pick a username and a password in the panel, paste the
// same pair here, and that shared secret is what signs the notification.
//
// It is also the sturdiest of the three, because it does not involve the
// buyer's browser at all. Shopier posts to us from its own servers once payment
// completes, so a buyer who closes the tab, loses signal, or never returns to
// the site still gets their report.
//
//   res  : base64( JSON )  — email, orderid, price, buyername, customernote, …
//   hash : HMAC-SHA256( res + username, password )
//
// Shopier expects HTTP 200 with the bare word "success" in the body. Anything
// else is read as a failed delivery and retried, which the route uses
// deliberately: a report that could not be sent asks to be told again.

/**
 * Verifies the notification signature, returning which encoding matched.
 *
 * Shopier's PHP sample writes the digest as hex and its Node samples produce
 * base64; the documentation does not say which is authoritative, and the field
 * order (`res + username`) is consistent across sources but never stated as a
 * guarantee. So all four plausible constructions are checked and the one that
 * matched is returned for the log.
 *
 * This does not weaken anything. Every candidate is computed with the same
 * shared password, so an attacker who does not have it cannot produce a valid
 * digest for any of them. It only means a panel that formats its digest the
 * other way does not silently reject every real payment.
 *
 * Real-world note: a live panel test on 22.08.2026 sent `hex res+username`,
 * which is why that candidate is first.
 *
 * @returns index of the matching format, or -1 when none matched
 */
export function verifyOsbSignatureFormat(
  username: string,
  password: string,
  res: string,
  providedHash: string,
): number {
  const provided = String(providedHash ?? "").trim();
  if (!provided || !password || !res) return -1;

  const candidates: Array<{ data: string; encoding: "hex" | "base64" }> = [
    { data: `${res}${username}`, encoding: "hex" },
    { data: `${res}${username}`, encoding: "base64" },
    { data: `${username}${res}`, encoding: "hex" },
    { data: `${username}${res}`, encoding: "base64" },
  ];

  for (let index = 0; index < candidates.length; index += 1) {
    const { data, encoding } = candidates[index];
    const expected = createHmac("sha256", password).update(data, "utf8").digest(encoding);

    // Hex is case-insensitive; base64 is not, and lowercasing it would accept
    // digests that differ.
    const left = encoding === "hex" ? provided.toLowerCase() : provided;
    const right = encoding === "hex" ? expected.toLowerCase() : expected;

    const a = Buffer.from(left, "utf8");
    const b = Buffer.from(right, "utf8");
    if (a.length === b.length && timingSafeEqual(a, b)) return index;
  }

  return -1;
}

export const OSB_SIGNATURE_FORMATS = [
  "hex res+username",
  "base64 res+username",
  "hex username+res",
  "base64 username+res",
] as const;

/** Decodes the base64 body as UTF-8 JSON. Returns null when it is neither. */
export function decodeOsbPayload(res: string): unknown {
  let json: string;
  try {
    json = Buffer.from(String(res ?? "").trim(), "base64").toString("utf8");
  } catch {
    return null;
  }

  // Buffer.from never throws on bad base64 — it drops what it cannot read — so
  // an unparseable result is the only signal that the input was not base64.
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export type OsbOrder = {
  /** Shopier's own order number. */
  orderId: string;
  email: string;
  buyerName: string;
  amount: string;
  currency: string;
  /** Product ids on the order — lets a shop selling several things filter. */
  productIds: string[];
  /** Our AST-XXXXXX code, when the buyer pasted it into the order note. */
  referenceCode: string | null;
  /** True for the panel's "send test notification" button. */
  isTest: boolean;
};

// The buyer types this into Shopier's note field, so it arrives with whatever
// spacing and casing they used, possibly inside a sentence.
const REFERENCE_PATTERN = /AST-[ABCDEFGHJKLMNPQRTUVWXYZ2346789]{6}/i;

/** Pulls the fields we act on out of Shopier's JSON. */
export function parseOsbOrder(payload: unknown): OsbOrder | null {
  if (typeof payload !== "object" || payload === null) return null;
  const data = payload as Record<string, unknown>;

  const text = (value: unknown) => String(value ?? "").trim();

  const productIds: string[] = [];
  const addProduct = (value: unknown) => {
    const id = text(value);
    if (id && !productIds.includes(id)) productIds.push(id);
  };

  addProduct(data.productid);
  const list = data.productlist;
  if (Array.isArray(list)) {
    for (const item of list) {
      if (item && typeof item === "object") {
        const entry = item as Record<string, unknown>;
        addProduct(entry.productid ?? entry.id ?? entry.product_id);
      } else {
        addProduct(item);
      }
    }
  }

  // Shopier has more than one name for the note field across panel versions,
  // and it is the only place an exact reference code can travel on this route.
  const note = [data.customernote, data.chatdetails, data.note, data.ordernote]
    .map(text)
    .join(" ");
  const match = REFERENCE_PATTERN.exec(note);

  const orderId = text(data.orderid ?? data.orderId ?? data.order_id);

  return {
    orderId,
    email: text(data.email ?? data.buyeremail).toLowerCase(),
    buyerName: [text(data.buyername), text(data.buyersurname)].filter(Boolean).join(" "),
    amount: text(data.price),
    currency: text(data.currency),
    productIds,
    referenceCode: match ? match[0].toUpperCase() : null,
    isTest: ["1", "true", "yes"].includes(text(data.istest).toLowerCase()),
  };
}
