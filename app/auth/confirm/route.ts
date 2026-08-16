import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeInternalPath } from "@/lib/auth/safe-path";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Landing route for every emailed auth link (verification and password reset).
//
// The links we send are built from generateLink's `hashed_token` rather than
// its ready-made `action_link`. The action_link goes to Supabase's own verify
// endpoint, which hands the session back in a URL fragment — a fragment never
// reaches the server, so an SSR app using cookie sessions cannot see it and the
// user lands logged out. Exchanging the token here with verifyOtp writes the
// session straight into cookies, which is what the rest of the app reads.

const allowedTypes: EmailOtpType[] = [
  "magiclink",
  "recovery",
  "signup",
  "email",
  "email_change",
];

function isAllowedType(value: string | null): value is EmailOtpType {
  return value !== null && (allowedTypes as string[]).includes(value);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  // `next` comes from a query string, so it is attacker-controllable: run it
  // through the same open-redirect guard the login flow uses.
  const next = safeInternalPath(url.searchParams.get("next")) ?? "/";

  if (!tokenHash || !isAllowedType(type)) {
    return NextResponse.redirect(new URL("/giris?hata=gecersiz-baglanti", url.origin));
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/giris?hata=servis", url.origin));
  }

  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });

  if (error) {
    // Expired or already-used link. Never echo the Supabase message back — it
    // distinguishes "no such token" from "expired", which is a small oracle.
    return NextResponse.redirect(new URL("/giris?hata=baglanti-suresi-doldu", url.origin));
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
