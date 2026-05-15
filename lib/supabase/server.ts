import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  publicEnvAvailable,
  publicSupabaseAnonKey,
  publicSupabaseUrl,
} from "@/lib/config/env";

// cache() memoizes the client for the lifetime of a single server request so
// every query function in the same render tree shares one client instance.
export const createServerSupabaseClient = cache(
  async (): Promise<SupabaseClient | null> => {
    if (!publicEnvAvailable) {
      return null;
    }

    const cookieStore = await cookies();

    return createServerClient(publicSupabaseUrl, publicSupabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server components can render read-only without mutating cookies.
          }
        },
      },
    });
  },
);
