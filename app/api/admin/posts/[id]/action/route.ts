import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/admin/audit";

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

  const { id: postId } = await context.params;
  const body = (await request.json()) as { action?: string; reason?: string };
  const action = body.action;
  const reason = (body.reason ?? "").trim();

  if (!action || !["delete", "restore"].includes(action)) {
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
    if (action === "delete") {
      await db.from("posts").update({
        is_deleted: true,
        deleted_by_admin: admin.userId,
        deleted_reason: reason || "Admin tarafından silindi",
      }).eq("id", postId);
    } else {
      await db.from("posts").update({
        is_deleted: false,
        deleted_by_admin: null,
        deleted_reason: null,
      }).eq("id", postId);
    }

    await writeAuditLog({
      adminId: admin.userId,
      adminUsername,
      action: `post_${action}`,
      targetType: "post",
      targetId: postId,
      details: { reason: reason || null },
    });

    return NextResponse.json({ success: true, data: { action, postId }, error: null });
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
