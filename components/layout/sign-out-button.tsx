"use client";

import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      return;
    }
    await supabase.auth.signOut();
    router.refresh();
  }

  return (
    <button className="button--muted" type="button" onClick={handleSignOut}>
      Çıkış Yap
    </button>
  );
}
