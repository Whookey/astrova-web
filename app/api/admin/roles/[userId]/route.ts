import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/admin/audit";
import type { AdminRole } from "@/lib/admin/types";

const VALID_ROLES: AdminRole[] = ["moderator", "admin", "super_admin"];

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const admin = await verifyAdminApiAccess("super_admin");
  if (!admin) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "UNAUTHORIZED", message: "Yetkisiz erişim" } },
      { status: 401 },
    );
  }

  const { userId } = await context.params;

  if (userId === admin.userId) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "SELF_ACTION", message: "Kendi erişiminizi kaldıramazsınız" } },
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

  const { error } = await db.from("admin_roles").delete().eq("user_id", userId);

  if (error) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "DB_ERROR", message: error.message } },
      { status: 500 },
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

  await writeAuditLog({
    adminId: admin.userId,
    adminUsername,
    action: "revoke_admin_role",
    targetType: "user",
    targetId: userId,
  });

  return NextResponse.json({ success: true, data: { userId }, error: null });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const admin = await verifyAdminApiAccess("super_admin");
  if (!admin) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "UNAUTHORIZED", message: "Yetkisiz erişim" } },
      { status: 401 },
    );
  }

  const { userId } = await context.params;
  const body = (await request.json()) as { role?: string };
  const newRole = body.role as AdminRole | undefined;

  if (!newRole || !VALID_ROLES.includes(newRole)) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "INVALID_ROLE", message: "Geçersiz rol" } },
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

  const { error } = await db
    .from("admin_roles")
    .update({ role: newRole })
    .eq("user_id", userId);

  if (error) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "DB_ERROR", message: error.message } },
      { status: 500 },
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

  await writeAuditLog({
    adminId: admin.userId,
    adminUsername,
    action: "update_admin_role",
    targetType: "user",
    targetId: userId,
    details: { newRole },
  });

  return NextResponse.json({ success: true, data: { userId, role: newRole }, error: null });
}
