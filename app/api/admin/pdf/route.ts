import { adminOturumuVar } from "@/lib/admin/oturum";
import { apiFailure } from "@/lib/api/response";
import { factsForOrder, synastryFactsForOrder } from "@/lib/report/fulfil";
import type { GeneratedReport } from "@/lib/report/generate";
import { renderReportPdf } from "@/lib/report/pdf";
import type { SynastryReport } from "@/lib/report/synastry-generate";
import { renderSynastryPdf } from "@/lib/report/synastry-pdf";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

// Hazırlanmış bir analizin PDF'i, /admin'den indirilmek için.
//
// Instagram mesajı PDF eki taşımıyor; müşteriye giden asıl şey rapor
// bağlantısı. PDF, WhatsApp'tan ya da e-postayla göndermek isteyen satıcı için.
// Metin veritabanında hazır, burada yalnızca çiziliyor — model çağrısı yok.

type Satir = Parameters<typeof synastryFactsForOrder>[0] & {
  report_json: GeneratedReport | SynastryReport | null;
};

export async function GET(request: Request) {
  if (!(await adminOturumuVar())) {
    return apiFailure("UNAUTHORIZED", "Oturum kapalı.", 401);
  }

  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  const db = createAdminSupabaseClient();
  if (!id || !db) return apiFailure("NOT_FOUND", "Kayıt bulunamadı.", 404);

  const { data, error } = await db
    .from("natal_orders")
    .select(
      "id,reference_code,email,birth_date,birth_time,birth_city,has_birth_time,status,report_generated_at,report_attempts,access_token,product,buyer_name,partner_name,partner_birth_date,partner_birth_time,partner_birth_city,partner_has_birth_time,report_json",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return apiFailure("NOT_FOUND", "Kayıt bulunamadı.", 404);
  const satir = data as Satir;
  if (!satir.report_json) return apiFailure("NOT_READY", "Analiz henüz hazır değil.", 409);

  const iliski = satir.product === "synastry" && Boolean(satir.partner_birth_date);
  const pdf = iliski
    ? await renderSynastryPdf({
        report: satir.report_json as SynastryReport,
        facts: synastryFactsForOrder(satir),
        referenceCode: satir.reference_code,
      })
    : await renderReportPdf({
        report: satir.report_json as GeneratedReport,
        facts: factsForOrder(satir),
        referenceCode: satir.reference_code,
      });

  const ad = iliski ? "iliski-analizi" : "dogum-haritasi";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="astrova-${ad}-${satir.reference_code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
