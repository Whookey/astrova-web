import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type ViewerAuthState = {
  userId: string | null;
  email: string | null;
  emailVerified: boolean;
};

// Auth-level facts about the current viewer that aren't on the profiles row.
// cache() keeps it to one getUser() round trip per request even though the
// shell and several pages ask for it.
export const getViewerAuthState = cache(async (): Promise<ViewerAuthState> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { userId: null, email: null, emailVerified: false };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, email: null, emailVerified: false };
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.email_confirmed_at),
  };
});
