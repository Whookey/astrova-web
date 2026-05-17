import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createAdminSupabaseClient } from "@/lib/admin/client";

// In-memory IP rate limiter: 10 attempts per minute per IP.
// Resets on server restart — acceptable since this is a lightweight guard
// in front of Supabase's own credential check.
const ipBucket = new Map<string, { count: number; resetAt: number }>();

function allowRequest(ip: string): boolean {
  const now = Date.now();
  const slot = ipBucket.get(ip);
  if (!slot || slot.resetAt < now) {
    ipBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (slot.count >= 10) return false;
  slot.count += 1;
  return true;
}

// Resolves a username to the auth email so the browser client can call
// supabase.auth.signInWithPassword(). Runs server-side with the service role
// key because resolve_login_email() was revoked from client roles in
// 202604251830 to prevent email enumeration via the public API.
//
// We deliberately return { email: null } (not a 404) for unknown usernames so
// the client always falls through to signInWithPassword and gets the same
// "invalid credentials" message regardless of whether the username exists.
export async function POST(request: Request) {
  const reqHeaders = await headers();
  const ip =
    reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    reqHeaders.get("x-real-ip") ??
    "unknown";

  if (!allowRequest(ip)) {
    return NextResponse.json({ error: "Çok sık denedin. Birazdan tekrar dene." }, { status: 429 });
  }

  const body = (await request.json().catch(() => ({}))) as { username?: unknown };
  const username = String(body.username ?? "").trim().toLowerCase();

  if (!username || username.length < 3 || !/^[a-z0-9_]+$/.test(username)) {
    return NextResponse.json({ email: null });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "Sunucu yapılandırması eksik." }, { status: 503 });
  }

  // Step 1: Look up the user's ID from their username in profiles
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .limit(1)
    .maybeSingle();

  if (!profile?.id) {
    return NextResponse.json({ email: null });
  }

  // Step 2: Fetch the auth email via the admin API (service role only)
  const { data: authData } = await admin.auth.admin.getUserById(profile.id);
  const email = authData?.user?.email ?? null;

  return NextResponse.json({ email });
}
