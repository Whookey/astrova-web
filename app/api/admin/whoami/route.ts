import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { publicSupabaseUrl, supabaseServiceRoleKey } from "@/lib/config/env";

// GET /api/admin/whoami
// Diagnostic endpoint — no auth guard on purpose.
// Returns exactly why admin access is working or failing.
// Remove or protect once the setup is confirmed.
export async function GET() {
  const checks: Record<string, string | boolean | null> = {};

  // 1. Env vars
  checks.supabase_url_set = Boolean(publicSupabaseUrl);
  checks.service_role_key_set = Boolean(supabaseServiceRoleKey);

  // 2. Server Supabase client
  const supabase = await createServerSupabaseClient();
  checks.server_client_ok = Boolean(supabase);

  if (!supabase) {
    return NextResponse.json({ ok: false, checks, reason: "server_client_failed" });
  }

  // 3. Auth session
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  checks.user_id = user?.id ?? null;
  checks.user_email = user?.email ?? null;
  checks.auth_error = authError?.message ?? null;

  if (!user) {
    return NextResponse.json({ ok: false, checks, reason: "not_authenticated" });
  }

  // 4. Admin client
  const adminClient = createAdminSupabaseClient();
  checks.admin_client_ok = Boolean(adminClient);

  if (!adminClient) {
    return NextResponse.json({
      ok: false,
      checks,
      reason: "admin_client_failed — SUPABASE_SERVICE_ROLE_KEY eksik veya hatalı",
    });
  }

  // 5. admin_roles row
  const { data: roleRow, error: roleError } = await adminClient
    .from("admin_roles")
    .select("role,permissions,user_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  checks.role_row = roleRow ? JSON.stringify(roleRow) : null;
  checks.role_error = roleError?.message ?? null;

  if (!roleRow) {
    return NextResponse.json({
      ok: false,
      checks,
      reason: `admin_roles tablosunda bu kullanıcı için kayıt yok (user_id: ${user.id})`,
      fix: `Supabase SQL editöründe şunu çalıştır: INSERT INTO public.admin_roles (user_id, role, permissions) VALUES ('${user.id}', 'super_admin', '{}') ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin';`,
    });
  }

  // 6. Profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("username,display_name")
    .eq("id", user.id)
    .limit(1)
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    checks,
    role: roleRow.role,
    permissions: roleRow.permissions,
    username: profile?.username ?? user.email,
    display_name: profile?.display_name,
    reason: "Erişim tamam — admin paneli açılabilmeli",
  });
}
