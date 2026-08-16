import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  publicEnvAvailable,
  publicSupabaseAnonKey,
  publicSupabaseUrl,
} from "@/lib/config/env";

// Anonymous, cookie-free Supabase client for public marketing/SEO pages.
//
// createServerSupabaseClient() reads cookies(), which opts a route out of
// static rendering entirely. The public horoscope/compatibility pages are
// prerendered and revalidated on a timer, so they must never touch cookies —
// they only ever read data that is public to an anonymous visitor anyway.
let publicClient: SupabaseClient | null = null;

export function createPublicSupabaseClient(): SupabaseClient | null {
  if (!publicEnvAvailable) return null;
  if (!publicClient) {
    publicClient = createClient(publicSupabaseUrl, publicSupabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return publicClient;
}
