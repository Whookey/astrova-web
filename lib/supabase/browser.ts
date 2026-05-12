"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  publicEnvAvailable,
  publicSupabaseAnonKey,
  publicSupabaseUrl,
} from "@/lib/config/env";

let browserClient: SupabaseClient | null = null;
let browserClientCookieSnapshot = "";

export function createBrowserSupabaseClient() {
  if (!publicEnvAvailable) {
    return null;
  }

  const cookieSnapshot = typeof document === "undefined" ? "" : document.cookie;
  if (browserClient && browserClientCookieSnapshot === cookieSnapshot) {
    return browserClient;
  }

  browserClient = createBrowserClient(publicSupabaseUrl, publicSupabaseAnonKey);
  browserClientCookieSnapshot = cookieSnapshot;
  return browserClient;
}
