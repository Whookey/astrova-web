import { randomBytes } from "node:crypto";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isMissingColumnError } from "@/lib/api/db-errors";
import { findCity } from "@/lib/astrology/cities";
import { buildNatalChart } from "@/lib/astrology/natal";
import { publicSiteUrl } from "@/lib/config/env";
import { sendEmail } from "@/lib/email/resend";
import { buildChartFacts, type ChartFacts } from "./facts";
import { renderReportEmail } from "./email";
import { generateReport, type GeneratedReport } from "./generate";
import { renderReportPdf } from "./pdf";
import { buildSynastryFacts, type SynastryFacts } from "./synastry-facts";
import { renderSynastryEmail } from "./synastry-email";
import { generateSynastryReport, type SynastryReport } from "./synastry-generate";
import { renderSynastryPdf } from "./synastry-pdf";

// Turns a paid order into a delivered report, unattended.
//
// Safe to call more than once for the same order: it claims the row by writing
// report_generated_at before doing the expensive work, so the immediate trigger
// and the periodic sweep cannot both bill a model call for the same customer.
//
// Iki urun var ve ikisi de bu hattan geciyor. Farkli olan tek sey hangi olgu
// sayfasinin hazirlandigi ve hangi sablonun cizildigi; odendi mi, kac kez
// denendi mi, e-postasi gitti mi sorulari ikisinde de ayni sutunlarda duruyor.

// Yeniden deneme artik islevin icinde degil sipurgenin elinde: sipurge bes
// dakikada bir calisiyor, yani 12 hak yaklasik bir saatlik bir pencere
// demek. Modelin gecici olarak 503 "overloaded" dondugu bir aralik bu
// pencerede rahat kapaniyor; uc hak, ayni araliga denk gelirse siparisi
// kalici failed birakiyordu.
const MAX_ATTEMPTS = 12;

const MONTHS_TR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

const BASE_COLUMNS =
  "id,reference_code,email,birth_date,birth_time,birth_city,has_birth_time,status,report_generated_at,report_attempts,access_token";

// 20260828_synastry_orders.sql ile gelenler. Ayri tutuluyorlar cunku migration
// calismadan once bu sutunlari isteyen bir select tum sorguyu hataya
// dusuruyor -- yani yeni kod, eski veritabaninda calisan doğum haritasi
// teslimatini da durduruyor. Eksik sutun bir teslimat kesintisi degil, yalnizca
// ikinci urunun henuz olmamasi demek.
const PRODUCT_COLUMNS =
  "product,buyer_name,partner_name,partner_birth_date,partner_birth_time,partner_birth_city,partner_has_birth_time";

type BirthFields = {
  birth_date: string;
  birth_time: string | null;
  birth_city: string;
  has_birth_time: boolean;
};

type OrderRow = BirthFields & {
  id: string;
  reference_code: string;
  email: string;
  status: string;
  report_generated_at: string | null;
  report_attempts: number;
  access_token: string | null;
  product?: string | null;
  buyer_name?: string | null;
  partner_name?: string | null;
  partner_birth_date?: string | null;
  partner_birth_time?: string | null;
  partner_birth_city?: string | null;
  partner_has_birth_time?: boolean | null;
};

export type FulfilResult =
  | { ok: true; orderId: string; skipped?: "already_delivered" | "not_paid" }
  | { ok: false; orderId: string; reason: string };

type Db = NonNullable<ReturnType<typeof createAdminSupabaseClient>>;

function birthLabelOf(row: BirthFields) {
  const [year, month, day] = row.birth_date.split("-").map(Number);
  const time = row.has_birth_time && row.birth_time ? `, ${row.birth_time.slice(0, 5)}` : "";
  return `${day} ${MONTHS_TR[month - 1]} ${year}${time}`;
}

function chartOf(row: BirthFields) {
  const [year, month, day] = row.birth_date.split("-").map(Number);
  const [hour, minute] =
    row.has_birth_time && row.birth_time ? row.birth_time.split(":").map(Number) : [12, 0];
  const city = findCity(row.birth_city);

  return {
    city,
    chart: buildNatalChart({
      year,
      month,
      day,
      hour: hour ?? 12,
      minute: minute ?? 0,
      latitude: city.latitude,
      longitude: city.longitude,
      hasBirthTime: row.has_birth_time,
    }),
  };
}

export function factsForOrder(row: BirthFields): ChartFacts {
  const { chart, city } = chartOf(row);
  return buildChartFacts(chart, { birthLabel: birthLabelOf(row), cityName: city.name });
}

/** True when the row carries a second person and can be read as a relationship order. */
function isSynastryOrder(row: OrderRow): boolean {
  return (
    row.product === "synastry" &&
    Boolean(row.partner_birth_date) &&
    Boolean(row.partner_birth_city)
  );
}

export function synastryFactsForOrder(row: OrderRow): SynastryFacts {
  const partner: BirthFields = {
    birth_date: row.partner_birth_date ?? row.birth_date,
    birth_time: row.partner_birth_time ?? null,
    birth_city: row.partner_birth_city ?? row.birth_city,
    has_birth_time: row.partner_has_birth_time ?? false,
  };

  const first = chartOf(row);
  const second = chartOf(partner);

  return buildSynastryFacts({
    a: {
      // Siparis formunda ad zorunlu; yine de bos gelirse rapor "Birinci kisi"
      // demeyi tercih ediyor -- ismi uydurmak, ismi soylememekten kotu.
      name: (row.buyer_name ?? "").trim() || "Birinci kişi",
      chart: first.chart,
      birthLabel: birthLabelOf(row),
      cityName: first.city.name,
    },
    b: {
      name: (row.partner_name ?? "").trim() || "İkinci kişi",
      chart: second.chart,
      birthLabel: birthLabelOf(partner),
      cityName: second.city.name,
    },
  });
}

/** Reads one order, falling back to the pre-synastry column list on an old database. */
async function loadOrder(
  db: Db,
  orderId: string,
  extra = "",
): Promise<{ row: OrderRow | null; reason?: string }> {
  const withProduct = await db
    .from("natal_orders")
    .select(`${BASE_COLUMNS},${PRODUCT_COLUMNS}${extra}`)
    .eq("id", orderId)
    .maybeSingle();

  if (!withProduct.error) {
    return { row: (withProduct.data as OrderRow | null) ?? null };
  }

  if (!isMissingColumnError(withProduct.error)) {
    return { row: null, reason: withProduct.error.message };
  }

  console.warn("fulfil: synastry columns missing, reading legacy shape", {
    scope: "lib_report_fulfil",
    hint: "20260828_synastry_orders.sql migration'ı çalıştırılmalı",
  });

  const legacy = await db
    .from("natal_orders")
    .select(`${BASE_COLUMNS}${extra}`)
    .eq("id", orderId)
    .maybeSingle();

  if (legacy.error) return { row: null, reason: legacy.error.message };
  return { row: (legacy.data as OrderRow | null) ?? null };
}

/** Writes the failed attempt back and decides whether the order is finished for good. */
async function recordFailure(
  db: Db,
  order: OrderRow,
  failure: { reason: string; transient?: boolean },
): Promise<FulfilResult> {
  // A quota ceiling or an overloaded model is not a bad order, and it clears
  // by itself — the free tier resets daily. Counting it against the attempts
  // would let one busy afternoon mark a paid order 'failed' for good, so the
  // claim is handed back and the sweep tries again later. Anything the model
  // actually answered still costs an attempt.
  const attempts = failure.transient ? order.report_attempts : order.report_attempts + 1;

  await db
    .from("natal_orders")
    .update({
      report_attempts: attempts,
      report_error: failure.reason.slice(0, 400),
      status: attempts >= MAX_ATTEMPTS ? "failed" : "paid",
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id);

  console.error("report generation failed", {
    scope: "lib_report_fulfil",
    orderId: order.id,
    product: order.product ?? "natal",
    attempts,
    reason: failure.reason,
  });
  return { ok: false, orderId: order.id, reason: failure.reason };
}

type Rendered = {
  subject: string;
  html: string;
  text: string;
  filename: string;
  pdf: () => Promise<Buffer>;
};

function renderNatal(
  order: OrderRow,
  report: GeneratedReport,
  facts: ChartFacts,
  reportUrl: string,
): Rendered {
  const { html, text } = renderReportEmail({
    report,
    facts,
    reportUrl,
    referenceCode: order.reference_code,
  });
  return {
    subject: `Doğum haritası analizin — ${order.reference_code}`,
    html,
    text,
    filename: `astrova-dogum-haritasi-${order.reference_code}.pdf`,
    pdf: () => renderReportPdf({ report, facts, referenceCode: order.reference_code }),
  };
}

function renderSynastry(
  order: OrderRow,
  report: SynastryReport,
  facts: SynastryFacts,
  reportUrl: string,
): Rendered {
  const { html, text } = renderSynastryEmail({
    report,
    facts,
    reportUrl,
    referenceCode: order.reference_code,
  });
  return {
    subject: `İlişki analiziniz — ${order.reference_code}`,
    html,
    text,
    filename: `astrova-iliski-raporu-${order.reference_code}.pdf`,
    pdf: () => renderSynastryPdf({ report, facts, referenceCode: order.reference_code }),
  };
}

/** Draws the PDF, sends the mail. A PDF that fails to draw never stops the delivery. */
async function send(order: OrderRow, rendered: Rendered) {
  // The PDF is what was sold, but it is an attachment, not the delivery: the
  // full report is in the message body too. If drawing the file fails the mail
  // still goes out complete rather than not at all.
  let pdf: Buffer | null = null;
  try {
    pdf = await rendered.pdf();
  } catch (error) {
    console.error("report pdf failed", {
      scope: "lib_report_fulfil",
      orderId: order.id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
  }

  return sendEmail({
    to: order.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    attachments: pdf ? [{ filename: rendered.filename, content: pdf }] : undefined,
  });
}

export async function fulfilOrder(orderId: string): Promise<FulfilResult> {
  const db = createAdminSupabaseClient();
  if (!db) return { ok: false, orderId, reason: "supabase yapılandırılmamış" };

  const { row, reason } = await loadOrder(db, orderId);
  if (!row) return { ok: false, orderId, reason: reason ?? "sipariş bulunamadı" };

  const order = row;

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

  const accessToken = order.access_token ?? randomBytes(24).toString("hex");
  const reportUrl = `${publicSiteUrl.replace(/\/$/, "")}/rapor/${accessToken}`;

  let rendered: Rendered;
  let stored: GeneratedReport | SynastryReport;

  if (isSynastryOrder(order)) {
    const facts = synastryFactsForOrder(order);
    const generated = await generateSynastryReport(facts);
    if (!generated.ok) return recordFailure(db, order, generated);
    stored = generated.report;
    rendered = renderSynastry(order, generated.report, facts, reportUrl);
  } else {
    const facts = factsForOrder(order);
    const generated = await generateReport(facts);
    if (!generated.ok) return recordFailure(db, order, generated);
    stored = generated.report;
    rendered = renderNatal(order, generated.report, facts, reportUrl);
  }

  const sent = await send(order, rendered);

  // The report is stored whether or not the mail lands. It cost a model call and
  // the customer can still reach it by link; losing it to a transient SMTP
  // failure would mean paying to write it twice.
  const update = await db
    .from("natal_orders")
    .update({
      report_json: stored as unknown as Record<string, unknown>,
      report_model: stored.model,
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

/**
 * Yazilmis ama gonderilememis raporu tekrar yollar.
 *
 * Uretim ile teslimat ayri iki basarisizlik: model raporu yazip da e-posta
 * saglayicisi o an cevap vermediginde satir `paid` kaliyor, `report_json`
 * doluyor ve `delivered_at` bos. Uretim supurgesi bu satiri hic gormuyor --
 * onun sorgusu `report_generated_at is null` diyor -- yani parasini odemis,
 * raporu yazilmis bir musteri hicbir seyin tekrar denemedigi bir bosluga
 * dusuyordu. Elindeki tek cikis, ekranda bir kez gordugu siparis numarasini
 * saklamis olmak.
 *
 * Burada model cagrisi yok: metin zaten veritabaninda. Maliyeti bir PDF cizimi
 * ve bir e-posta; deneme sayaci uretimle ayni sutunu kullaniyor, boylece
 * kalici olarak gecersiz bir adres sonsuza kadar denenmiyor.
 */
export async function redeliverOrder(orderId: string): Promise<FulfilResult> {
  const db = createAdminSupabaseClient();
  if (!db) return { ok: false, orderId, reason: "supabase yapılandırılmamış" };

  const { row, reason } = await loadOrder(db, orderId, ",report_json,delivered_at");
  if (!row) return { ok: false, orderId, reason: reason ?? "sipariş bulunamadı" };

  const order = row as OrderRow & {
    report_json: GeneratedReport | SynastryReport | null;
    delivered_at: string | null;
  };

  if (order.delivered_at || order.status === "delivered") {
    return { ok: true, orderId, skipped: "already_delivered" };
  }
  if (!order.report_json) return { ok: true, orderId, skipped: "not_paid" };
  if (order.report_attempts >= MAX_ATTEMPTS) {
    return { ok: false, orderId, reason: "deneme hakkı doldu" };
  }

  // Satiri once claim et: ust uste binen iki supurge ayni kisiye ayni raporu
  // iki kez yollamasin.
  const claim = await db
    .from("natal_orders")
    .update({ report_attempts: order.report_attempts + 1, updated_at: new Date().toISOString() })
    .eq("id", order.id)
    .eq("report_attempts", order.report_attempts)
    .select("id");

  if (claim.error || (claim.data?.length ?? 0) === 0) {
    return { ok: true, orderId, skipped: "already_delivered" };
  }

  const accessToken = order.access_token ?? randomBytes(24).toString("hex");
  const reportUrl = `${publicSiteUrl.replace(/\/$/, "")}/rapor/${accessToken}`;

  const rendered = isSynastryOrder(order)
    ? renderSynastry(
        order,
        order.report_json as SynastryReport,
        synastryFactsForOrder(order),
        reportUrl,
      )
    : renderNatal(order, order.report_json as GeneratedReport, factsForOrder(order), reportUrl);

  const sent = await send(order, rendered);

  await db
    .from("natal_orders")
    .update({
      access_token: accessToken,
      report_error: sent.ok ? null : `rapor üretildi ama e-posta gönderilemedi (${sent.reason})`,
      status: sent.ok ? "delivered" : "paid",
      delivered_at: sent.ok ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id);

  if (!sent.ok) {
    console.error("report redelivery failed", {
      scope: "lib_report_fulfil",
      orderId: order.id,
      reason: sent.reason,
    });
    return { ok: false, orderId, reason: `e-posta gönderilemedi (${sent.reason})` };
  }

  return { ok: true, orderId };
}

/** Raporu yazilmis ama e-postasi gitmemis siparisler. */
export async function listOrdersAwaitingDelivery(limit = 5): Promise<string[]> {
  const db = createAdminSupabaseClient();
  if (!db) return [];

  const { data, error } = await db
    .from("natal_orders")
    .select("id")
    .eq("status", "paid")
    .not("report_generated_at", "is", null)
    .is("delivered_at", null)
    .lt("report_attempts", MAX_ATTEMPTS)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    console.error("awaiting-delivery query failed", {
      scope: "lib_report_fulfil",
      error: error.message,
    });
    return [];
  }

  return (data ?? []).map((row) => String(row.id));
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
