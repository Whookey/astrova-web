import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/admin/audit";
import type { AdminReportAction } from "@/lib/admin/types";

const VALID_ACTIONS: AdminReportAction[] = [
  "dismiss", "resolve", "reviewing", "remove_content", "ban_target",
];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdminApiAccess("moderator");
  if (!admin) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "UNAUTHORIZED", message: "Yetkisiz erişim" } },
      { status: 401 },
    );
  }

  const { id: reportId } = await context.params;
  const body = (await request.json()) as { action?: string };
  const action = body.action as AdminReportAction | undefined;

  if (!action || !VALID_ACTIONS.includes(action)) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "INVALID_ACTION", message: "Geçersiz eylem" } },
      { status: 400 },
    );
  }

  const db = createAdminSupabaseClient();
  if (!db) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "DB_ERROR", message: "Veritabanı bağlantısı yok" } },
      { status: 503 },
    );
  }

  // Get report details
  const { data: report } = await db
    .from("reports")
    .select("id,target_type,target_id,reporter_id,status")
    .eq("id", reportId)
    .limit(1)
    .maybeSingle();

  if (!report) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "NOT_FOUND", message: "Rapor bulunamadı" } },
      { status: 404 },
    );
  }

  const supabase = await createServerSupabaseClient();
  let adminUsername = admin.userId.slice(0, 8);
  if (supabase) {
    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", admin.userId)
      .limit(1)
      .maybeSingle();
    adminUsername = prof?.username ?? adminUsername;
  }

  try {
    // Map action to report status update
    const statusMap: Partial<Record<AdminReportAction, string>> = {
      dismiss: "dismissed",
      resolve: "resolved",
      reviewing: "reviewing",
      remove_content: "resolved",
      ban_target: "resolved",
    };

    const newStatus = statusMap[action];
    if (newStatus) {
      await db.from("reports").update({ status: newStatus }).eq("id", reportId);
    }

    // If removing content, soft-delete the post
    if (action === "remove_content" && report.target_type === "post") {
      await db
        .from("posts")
        .update({
          is_deleted: true,
          deleted_by_admin: admin.userId,
          deleted_reason: "Admin tarafından rapor üzerine kaldırıldı",
        })
        .eq("id", report.target_id);
    }

    // If banning target user
    if (action === "ban_target" && report.target_type === "profile") {
      await db
        .from("profiles")
        .update({ is_banned: true, ban_reason: "Raporlar üzerine yasaklandı" })
        .eq("id", report.target_id);

      await db.from("admin_moderation_log").insert({
        user_id: report.target_id,
        action: "ban",
        reason: "Raporlar üzerine yasaklandı",
        admin_id: admin.userId,
        is_active: true,
      });
    }

    await writeAuditLog({
      adminId: admin.userId,
      adminUsername,
      action: `report_${action}`,
      targetType: "report",
      targetId: reportId,
      details: { targetType: report.target_type, targetId: report.target_id },
    });

    return NextResponse.json({ success: true, data: { action, reportId }, error: null });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: "ACTION_FAILED",
          message: err instanceof Error ? err.message : "İşlem başarısız",
        },
      },
      { status: 500 },
    );
  }
}
