import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import type { AdminRole, AdminSession } from "@/lib/admin/types";

const roleHierarchy: Record<AdminRole, number> = {
  moderator: 1,
  admin: 2,
  super_admin: 3,
};

export async function requireAdminAccess(
  minRole: AdminRole = "moderator",
): Promise<AdminSession> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/admin-error?reason=config");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/giris?next=/admin");

  const adminClient = createAdminSupabaseClient();
  if (!adminClient) redirect("/admin-error?reason=config");

  const { data: roleRow, error: roleError } = await adminClient
    .from("admin_roles")
    .select("role,permissions,user_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (roleError) redirect("/admin-error?reason=db");
  if (!roleRow) redirect("/admin-error?reason=no_role");

  const userLevel = roleHierarchy[roleRow.role as AdminRole] ?? 0;
  const requiredLevel = roleHierarchy[minRole];
  if (userLevel < requiredLevel) redirect("/admin-error?reason=insufficient_role");

  const { data: profile } = await supabase
    .from("profiles")
    .select("username,display_name,avatar_url")
    .eq("id", user.id)
    .limit(1)
    .maybeSingle();

  return {
    userId: user.id,
    username: profile?.username ?? user.email ?? user.id,
    displayName: profile?.display_name ?? "Admin",
    avatarUrl: (profile?.avatar_url as string | null) ?? null,
    role: roleRow.role as AdminRole,
    permissions: (roleRow.permissions as string[]) ?? [],
  };
}

export async function verifyAdminApiAccess(
  minRole: AdminRole = "moderator",
): Promise<{ userId: string; role: AdminRole; permissions: string[] } | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const adminClient = createAdminSupabaseClient();
  if (!adminClient) return null;

  const { data: roleRow } = await adminClient
    .from("admin_roles")
    .select("role,permissions")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!roleRow) return null;

  const userLevel = roleHierarchy[roleRow.role as AdminRole] ?? 0;
  const requiredLevel = roleHierarchy[minRole];
  if (userLevel < requiredLevel) return null;

  return {
    userId: user.id,
    role: roleRow.role as AdminRole,
    permissions: (roleRow.permissions as string[]) ?? [],
  };
}
