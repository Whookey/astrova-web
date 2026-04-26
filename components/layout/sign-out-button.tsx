"use client";

import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function SignOutButton() {
  return <SignOutButtonInner />;
}

export function SignOutButtonInner({
  className = "button--muted",
  label = "Çıkış Yap",
}: Readonly<{
  className?: string;
  label?: string;
}>) {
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
    <button className={className} type="button" onClick={handleSignOut}>
      {label}
    </button>
  );
}
