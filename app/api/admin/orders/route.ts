import { writeAuditLog } from "@/lib/admin/audit";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { isMissingTableError } from "@/lib/api/db-errors";
import { cronSecret } from "@/lib/config/env";
import { listOrders } from "@/lib/orders/queries";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders/types";

// Order fulfilment.
//
// Until a payment provider webhook exists, "paid" is a human judgement made
// against the provider's own dashboard — so every transition is written to the
// audit log. That log is the only record of who marked a report delivered.

export async function GET() {
  const admin = await verifyAdminApiAccess("admin");
  if (!admin) return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);

  const view = await listOrders(200);
  return apiSuccess(view);
}

export async function POST(request: Request) {
  const admin = await verifyAdminApiAccess("admin");
  if (!admin) return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    status?: string;
    note?: string;
  } | null;

  const id = String(body?.id ?? "");
  const status = String(body?.status ?? "") as OrderStatus;

  if (!id || !(ORDER_STATUSES as readonly string[]).includes(status)) {
    return apiFailure("INVALID_INPUT", "Geçersiz istek.", 400);
  }

  const db = createAdminSupabaseClient();
  if (!db) return apiFailure("SERVICE_UNAVAILABLE", "Servis kullanılamıyor.", 503);

  const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (typeof body?.note === "string") {
    patch.note = body.note.trim().slice(0, 500) || null;
  }

  const { error } = await db.from("natal_orders").update(patch).eq("id", id);

  if (error) {
    if (isMissingTableError(error)) {
      return apiFailure("MIGRATION_MISSING", "natal_orders tablosu yok.", 503);
    }
    console.error("order status update failed", {
      scope: "api_admin_orders",
      error: error.message,
    });
    return apiFailure("ACTION_FAILED", "İşlem başarısız.", 500);
  }

  await writeAuditLog({
    adminId: admin.userId,
    adminUsername: admin.userId.slice(0, 8),
    action: `order_${status}`,
    targetType: "natal_order",
    targetId: id,
  });

  // Marking an order paid is the whole trigger: the report writes and sends
  // itself from here. Fired and abandoned after two seconds because generation
  // takes a minute or more — on Netlify the route carries on as its own
  // invocation once this request disconnects, and a scheduled sweep re-runs
  // anything that never completed.
  if (status === "paid") {
    void fetch(new URL("/api/natal/fulfil", request.url), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cron-secret": cronSecret,
      },
      body: JSON.stringify({ orderId: id }),
      signal: AbortSignal.timeout(2000),
    }).catch(() => {});
  }

  return apiSuccess({ id, status });
}
