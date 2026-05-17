"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  publicEnvAvailable,
  publicSupabaseAnonKey,
  publicSupabaseUrl,
} from "@/lib/config/env";

// Singleton supabase client for the browser. The previous implementation used
// a `document.cookie` snapshot as the cache key — that breaks once the auth
// cookies are HttpOnly (the snapshot never changes after a real session
// refresh, so we never re-create the client, but more importantly we also
// hold a stale token in the @supabase/ssr cookie adapter cache). The SSR
// client subscribes to its own cookie store and refreshes the access token
// itself, so a plain singleton is the correct pattern.
let browserClient: SupabaseClient | null = null;

export function createBrowserSupabaseClient() {
  if (!publicEnvAvailable) {
    return null;
  }
  if (!browserClient) {
    browserClient = createBrowserClient(publicSupabaseUrl, publicSupabaseAnonKey);
  }
  return browserClient;
}
