import { apiFailure, apiSuccess } from "@/lib/api/response";
import { isMissingTableError } from "@/lib/api/db-errors";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

// Ödeme sonrası bekleyişin durumu.
//
// Rapor üretimi ölçülen son teslimatta 25 saniye sürdü, sonra e-posta gitti.
// Müşteri o sırada sabit bir "birkaç dakika içinde gelecek" yazısına bakıyor ve
// ne olduğunu bilmiyor — bekleyişin en kötü tarafı süresi değil, sessizliği.
//
// Uç bilerek yalnızca *durum* döner: raporun bağlantısını değil. Sipariş
// numarası ekranda, e-postada ve tarayıcı geçmişinde dolaşan bir dize; rapor
// ise doğum tarihi, saati ve şehri olan kişisel bir belge. Bağlantıyı açan kapı
// iki parça ister ve /raporumu-bul'dadır.

const CODE_PATTERN = /^AST-[A-Z0-9]{6}$/;

export async function GET(request: Request) {
  const limit = await enforceRateLimit({
    request,
    action: "natal_order_status",
    max: 120,
    windowSeconds: 10 * 60,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok fazla istek.", 429);
  }

  const code = new URL(request.url).searchParams.get("kod")?.trim().toUpperCase() ?? "";
  if (!CODE_PATTERN.test(code)) {
    return apiFailure("INVALID_INPUT", "Sipariş numarası okunamadı.", 400);
  }

  const db = createAdminSupabaseClient();
  if (!db) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const { data, error } = await db
    .from("natal_orders")
    .select("status,report_json,delivered_at")
    .eq("reference_code", code)
    .maybeSingle();

  if (error && isMissingTableError(error)) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }
  if (error || !data) {
    return apiSuccess({ state: "unknown" as const });
  }

  const row = data as { status: string; report_json: unknown; delivered_at: string | null };

  if (row.delivered_at && row.report_json) return apiSuccess({ state: "ready" as const });
  if (row.report_json) return apiSuccess({ state: "sending" as const });
  if (row.status === "failed") return apiSuccess({ state: "failed" as const });
  if (row.status === "pending") return apiSuccess({ state: "unpaid" as const });
  return apiSuccess({ state: "preparing" as const });
}
