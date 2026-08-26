import { randomBytes } from "node:crypto";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { findCity } from "@/lib/astrology/cities";
import { buildNatalChart } from "@/lib/astrology/natal";
import { publicSiteUrl } from "@/lib/config/env";
import { sendEmail } from "@/lib/email/resend";
import { buildChartFacts, type ChartFacts } from "./facts";
import { renderReportEmail } from "./email";
import { generateReport } from "./generate";
import { renderReportPdf } from "./pdf";

// Turns a paid order into a delivered report, unattended.
//
// Safe to call more than once for the same order: it claims the row by writing
// report_generated_at before doing the expensive work, so the immediate trigger
// and the periodic sweep cannot both bill a model call for the same customer.

// Yeniden deneme artik islevin icinde degil sipurgenin elinde: sipurge on
// dakikada bir calisiyor, yani 12 hak yaklasik iki saatlik bir pencere
// demek. Modelin gecici olarak 503 "overloaded" dondugu bir aralik bu
// pencerede rahat kapaniyor; uc hak, ayni araliga denk gelirse siparisi
// kalici failed birakiyordu.
const MAX_ATTEMPTS = 12;

const MONTHS_TR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

type OrderRow = {
  id: string;
  reference_code: string;
  email: string;
  birth_date: string;
  birth_time: string | null;
  birth_city: string;
  has_birth_time: boolean;
  status: string;
  report_generated_at: string | null;
  report_attempts: number;
  access_token: string | null;
};

export type FulfilResult =
  | { ok: true; orderId: string; skipped?: "already_delivered" | "not_paid" }
  | { ok: false; orderId: string; reason: string };

function birthLabelOf(row: OrderRow) {
  const [year, month, day] = row.birth_date.split("-").map(Number);
  const time = row.has_birth_time && row.birth_time ? `, ${row.birth_time.slice(0, 5)}` : "";
  return `${day} ${MONTHS_TR[month - 1]} ${year}${time}`;
}

export function factsForOrder(row: {
  birth_date: string;
  birth_time: string | null;
  birth_city: string;
  has_birth_time: boolean;
}): ChartFacts {
  const [year, month, day] = row.birth_date.split("-").map(Number);
  const [hour, minute] =
    row.has_birth_time && row.birth_time
      ? row.birth_time.split(":").map(Number)
      : [12, 0];
  const city = findCity(row.birth_city);

  const chart = buildNatalChart({
    year,
    month,
    day,
    hour: hour ?? 12,
    minute: minute ?? 0,
    latitude: city.latitude,
    longitude: city.longitude,
    hasBirthTime: row.has_birth_time,
  });

  return buildChartFacts(chart, {
    birthLabel: birthLabelOf(row as OrderRow),
    cityName: city.name,
  });
}

export async function fulfilOrder(orderId: string): Promise<FulfilResult> {
  const db = createAdminSupabaseClient();
  if (!db) return { ok: false, orderId, reason: "supabase yapılandırılmamış" };

  const { data, error } = await db
    .from("natal_orders")
    .select(
      "id,reference_code,email,birth_date,birth_time,birth_city,has_birth_time,status,report_generated_at,report_attempts,access_token",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, orderId, reason: error?.message ?? "sipariş bulunamadı" };
  }

  const order = data as OrderRow;

  if (order.status === "delivered" || order.report_generated_at) {
    return { ok: true, orderId, skipped: "already_delivered" };
  }
  if (order.status !== "paid" && order.status !== "failed") {
    return { ok: true, orderId, skipped: "not_paid" };
  }
  if (order.report_attempts >= MAX_ATTEMPTS) {
    return { ok: false, orderId, reason: "deneme hakkı doldu" };
  }

  // Claim the row before the expensive call so a concurrent sweep steps aside.
  const claim = await db
    .from("natal_orders")
    .update({ report_attempts: order.report_attempts + 1, updated_at: new Date().toISOString() })
    .eq("id", order.id)
    .eq("report_attempts", order.report_attempts)
    .select("id");

  if (claim.error || (claim.data?.length ?? 0) === 0) {
    return { ok: true, orderId, skipped: "already_delivered" };
  }

  const facts = factsForOrder(order);
  const generated = await generateReport(facts);

  if (!generated.ok) {
    // A quota ceiling or an overloaded model is not a bad order, and it clears
    // by itself — the free tier resets daily. Counting it against the three
    // attempts would let one busy afternoon mark a paid order 'failed' for
    // good, so the claim is handed back and the sweep tries again later.
    // Anything the model actually answered still costs an attempt.
    const attempts = generated.transient ? order.report_attempts : order.report_attempts + 1;

    await db
      .from("natal_orders")
      .update({
        report_attempts: attempts,
        report_error: generated.reason.slice(0, 400),
        status: attempts >= MAX_ATTEMPTS ? "failed" : "paid",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    console.error("report generation failed", {
      scope: "lib_report_fulfil",
      orderId: order.id,
      attempts,
      reason: generated.reason,
    });
    return { ok: false, orderId, reason: generated.reason };
  }

  const accessToken = order.access_token ?? randomBytes(24).toString("hex");
  const reportUrl = `${publicSiteUrl.replace(/\/$/, "")}/rapor/${accessToken}`;

  const { html, text } = renderReportEmail({
    report: generated.report,
    facts,
    reportUrl,
    referenceCode: order.reference_code,
  });

  // The PDF is what was sold, but it is an attachment, not the delivery: the
  // full report is in the message body too. If drawing the file fails the mail
  // still goes out complete rather than not at all.
  let pdf: Buffer | null = null;
  try {
    pdf = await renderReportPdf({
      report: generated.report,
      facts,
      referenceCode: order.reference_code,
    });
  } catch (error) {
    console.error("report pdf failed", {
      scope: "lib_report_fulfil",
      orderId: order.id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
  }

  const sent = await sendEmail({
    to: order.email,
    subject: `Doğum haritası raporun — ${order.reference_code}`,
    html,
    text,
    attachments: pdf
      ? [{ filename: `astrova-dogum-haritasi-${order.reference_code}.pdf`, content: pdf }]
      : undefined,
  });

  // The report is stored whether or not the mail lands. It cost a model call and
  // the customer can still reach it by link; losing it to a transient SMTP
  // failure would mean paying to write it twice.
  const update = await db
    .from("natal_orders")
    .update({
      report_json: generated.report as unknown as Record<string, unknown>,
      report_model: generated.report.model,
      report_generated_at: new Date().toISOString(),
      report_error: sent.ok ? null : `rapor üretildi ama e-posta gönderilemedi (${sent.reason})`,
      access_token: accessToken,
      status: sent.ok ? "delivered" : "paid",
      delivered_at: sent.ok ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id);

  if (update.error) {
    console.error("report save failed", {
      scope: "lib_report_fulfil",
      orderId: order.id,
      error: update.error.message,
    });
    return { ok: false, orderId, reason: update.error.message };
  }

  if (!sent.ok) {
    return { ok: false, orderId, reason: `e-posta gönderilemedi (${sent.reason})` };
  }

  return { ok: true, orderId };
}

/** Paid orders that still have no report — the sweep's work list. */
export async function listOrdersAwaitingReport(limit = 10): Promise<string[]> {
  const db = createAdminSupabaseClient();
  if (!db) return [];

  const { data, error } = await db
    .from("natal_orders")
    .select("id")
    .eq("status", "paid")
    .is("report_generated_at", null)
    .lt("report_attempts", MAX_ATTEMPTS)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    console.error("awaiting-report query failed", {
      scope: "lib_report_fulfil",
      error: error.message,
    });
    return [];
  }

  return (data ?? []).map((row) => String(row.id));
}
