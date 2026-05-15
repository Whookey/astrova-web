import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/admin/audit";
import type { AdminRole } from "@/lib/admin/types";

const VALID_ROLES: AdminRole[] = ["moderator", "admin", "super_admin"];

export async function GET() {
  const admin = await verifyAdminApiAccess("super_admin");
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const db = createAdminSupabaseClient();
  if (!db) return NextResponse.json({ error: "Veritabanı bağlantısı yok" }, { status: 503 });

  const { data } = await db
    .from("admin_roles")
    .select("user_id,role,permissions,granted_by,notes,created_at")
    .order("created_at", { ascending: false });

  return NextResponse.json({ success: true, data: data ?? [], error: null });
}

export async function POST(request: Request) {
  const admin = await verifyAdminApiAccess("super_admin");
  if (!admin) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "UNAUTHORIZED", message: "Yetkisiz erişim" } },
      { status: 401 },
    );
  }

  const body = (await request.json()) as { username?: string; role?: string };
  const username = body.username?.trim().toLowerCase();
  const role = body.role as AdminRole | undefined;

  if (!username || !role || !VALID_ROLES.includes(role)) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "INVALID_INPUT", message: "Geçersiz kullanıcı adı veya rol" } },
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

  const { data: profile } = await db
    .from("profiles")
    .select("id,username,display_name,avatar_url")
    .eq("username", username)
    .limit(1)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json(
      { success: false, data: null, error: { code: "USER_NOT_FOUND", message: `@${username} bulunamadı` } },
      { status: 404 },
    );
  }

  const { error } = await db.from("admin_roles").upsert({
    user_id: String(profile.id ?? ""),
    role,
    permissions: [],
    granted_by: admin.userId,
  });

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
    action: "grant_admin_role",
    targetType: "user",
    targetId: String(profile.id ?? ""),
    details: { role, username },
  });

  return NextResponse.json({
    success: true,
    data: {
      user_id: String(profile.id ?? ""),
      role,
      permissions: [],
      granted_by: admin.userId,
      notes: null,
      created_at: new Date().toISOString(),
      username: String(profile.username ?? ""),
      display_name: String(profile.display_name ?? ""),
      avatar_url: (profile.avatar_url as string | null) ?? null,
    },
    error: null,
  });
}
