import { createAdminSupabaseClient } from "@/lib/admin/client";
import { isMissingTableError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import {
  natalReportCheckoutUrl,
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
} from "@/lib/config/env";
import { renderAbandonedOrderEmail } from "@/lib/email/natal-report";
import { sendEmail } from "@/lib/email/resend";
import { isAuthorizedCronRequest } from "@/lib/social/cron-auth";

// Recovers abandoned checkouts.
//
// An order row is written before the buyer leaves for the payment page, so one
// still 'pending' two hours later is someone who wanted this, filled in their
// birth data, and did not come back. Nothing else in the system ever contacts
// them again — the free chart already went out and no other mail is scheduled.
//
// Three rules keep this a nudge rather than a nuisance:
//
//   - Only after MIN_AGE_HOURS, so it never races a buyer still typing their
//     card number into Shopier.
//   - Only before MAX_AGE_HOURS, because a reminder about a week-old impulse is
//     a cold email to someone who has forgotten the site.
//   - Once per order, enforced by claiming the row before sending.

const MIN_AGE_HOURS = 2;
const MAX_AGE_HOURS = 72;
const BATCH = 20;

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

type PendingRow = {
  id: string;
  reference_code: string;
  email: string;
  birth_date: string;
  birth_time: string | null;
  birth_city: string;
  has_birth_time: boolean;
  sun_sign: string | null;
  moon_sign: string | null;
  rising_sign: string | null;
};

const MONTHS_TR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

function birthLabelOf(row: PendingRow) {
  const [year, month, day] = row.birth_date.split("-").map(Number);
  const time = row.has_birth_time && row.birth_time ? `, ${row.birth_time.slice(0, 5)}` : "";
  return `${day} ${MONTHS_TR[month - 1]} ${year}${time}`;
}

export async function POST(request: Request) {
  const isCron = isAuthorizedCronRequest(request);
  const admin = isCron ? null : await verifyAdminApiAccess("admin");
  if (!isCron && !admin) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  // With no checkout URL there is nowhere to send them back to, and a reminder
  // whose button goes nowhere is worse than no reminder.
  if (!natalReportEnabled) {
    return apiSuccess({ skipped: "not_for_sale", reminded: 0 });
  }

  const db = createAdminSupabaseClient();
  if (!db) return apiFailure("SERVICE_UNAVAILABLE", "Servis kullanılamıyor.", 503);

  const now = Date.now();
  const youngest = new Date(now - MIN_AGE_HOURS * 3600_000).toISOString();
  const oldest = new Date(now - MAX_AGE_HOURS * 3600_000).toISOString();

  const { data, error } = await db
    .from("natal_orders")
    .select(
      "id,reference_code,email,birth_date,birth_time,birth_city,has_birth_time,sun_sign,moon_sign,rising_sign",
    )
    .eq("status", "pending")
    .is("reminder_sent_at", null)
    .lt("created_at", youngest)
    .gt("created_at", oldest)
    .order("created_at", { ascending: true })
    .limit(BATCH);

  if (error) {
    // The column arrives with 20260820_natal_order_reminders.sql. Before that
    // migration runs this route reports it rather than looking like a no-op,
    // and nothing else in the order flow is affected.
    if (isMissingTableError(error) || error.code === "42703") {
      return apiSuccess({ skipped: "migration_missing", reminded: 0 });
    }
    console.error("abandoned order sweep failed", {
      scope: "api_natal_remind",
      error: error.message,
    });
    return apiFailure("SWEEP_FAILED", "Sipariş listesi okunamadı.", 503);
  }

  const rows = (data ?? []) as PendingRow[];
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? natalReportCurrency;
  const priceLabel = `${symbol}${natalReportPrice}`;

  let reminded = 0;

  for (const row of rows) {
    // Claim first. If the send fails afterwards this order simply never gets a
    // reminder — the strictly better failure, because the alternative is
    // mailing the same person on every sweep when the claim comes last.
    const { error: claimError } = await db
      .from("natal_orders")
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq("id", row.id)
      .is("reminder_sent_at", null);

    if (claimError) continue;

    const checkout = new URL(natalReportCheckoutUrl);
    checkout.searchParams.set("ref", row.reference_code);

    const { html, text } = renderAbandonedOrderEmail({
      referenceCode: row.reference_code,
      birthLabel: birthLabelOf(row),
      cityName: row.birth_city,
      sunSign: row.sun_sign ?? "—",
      moonSign: row.moon_sign ?? "—",
      risingSign: row.rising_sign,
      checkoutUrl: checkout.toString(),
      priceLabel,
    });

    const sent = await sendEmail({
      to: row.email,
      subject: "Siparişin yarım kalmış — haritan hazır",
      html,
      text,
    });

    if (sent.ok) reminded += 1;
  }

  return apiSuccess({ candidates: rows.length, reminded });
}
