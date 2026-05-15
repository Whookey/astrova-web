import { createClient } from "@supabase/supabase-js";
import { publicSupabaseUrl, supabaseServiceRoleKey } from "@/lib/config/env";

export function createAdminSupabaseClient() {
  if (!publicSupabaseUrl || !supabaseServiceRoleKey) return null;
  return createClient(publicSupabaseUrl, supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
