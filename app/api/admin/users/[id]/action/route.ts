import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/admin/audit";
import type { UserModerationAction } from "@/lib/admin/types";

const VALID_ACTIONS: UserModerationAction[] = [
  "ban", "unban", "suspend", "unsuspend", "mute", "unmute",
  "warn", "verify", "unverify", "delete_account",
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

  const { id: targetUserId } = await context.params;

  const body = (await request.json()) as { action?: string; reason?: string };
  const action = body.action as UserModerationAction | undefined;
  const reason = (body.reason ?? "").trim().slice(0, 500);

  if (!action || !VALID_ACTIONS.includes(action)) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "INVALID_ACTION", message: "Geçersiz eylem" } },
      { status: 400 },
    );
  }

  if (action === "delete_account" && admin.role !== "super_admin") {
    return NextResponse.json(
      { success: false, data: null, error: { code: "FORBIDDEN", message: "Hesap silme yalnızca Süper Admin için" } },
      { status: 403 },
    );
  }

  if (targetUserId === admin.userId) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "SELF_ACTION", message: "Kendi hesabınıza işlem yapamazsınız" } },
      { status: 400 },
    );
  }

  const db = createAdminSupabaseClient();
  if (!db) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "DB_ERROR", message: "Veritabanı bağlantısı kurulamadı" } },
      { status: 503 },
    );
  }

  // Get admin's username for audit log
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
    if (action === "delete_account") {
      const { error } = await db.auth.admin.deleteUser(targetUserId);
      if (error) throw error;
    } else if (action === "ban") {
      await db
        .from("profiles")
        .update({ is_banned: true, ban_reason: reason || null })
        .eq("id", targetUserId);
    } else if (action === "unban") {
      await db
        .from("profiles")
        .update({ is_banned: false, ban_reason: null })
        .eq("id", targetUserId);
    } else if (action === "verify") {
      await db
        .from("profiles")
        .update({ is_verified: true })
        .eq("id", targetUserId);
    } else if (action === "unverify") {
      await db
        .from("profiles")
        .update({ is_verified: false })
        .eq("id", targetUserId);
    }

    // Always record in moderation log (except delete_account which removes the row)
    if (action !== "delete_account") {
      await db.from("admin_moderation_log").insert({
        user_id: targetUserId,
        action,
        reason: reason || action,
        admin_id: admin.userId,
        is_active: true,
      });
    }

    await writeAuditLog({
      adminId: admin.userId,
      adminUsername,
      action,
      targetType: "user",
      targetId: targetUserId,
      details: { reason: reason || null, role: admin.role },
    });

    return NextResponse.json({ success: true, data: { action }, error: null });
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
