import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Touch the user's daily login streak. Idempotent within a UTC day — calling
// it multiple times in one day does not double-count. Safe to fire on every
// authenticated app load.
//
// Backed by the touch_daily_streak() RPC added in migration 202605170100.
// Falls back to a generic shape if the RPC isn't installed yet so the client
// never breaks.
export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ ok: false, error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  // 12 touches per minute is well above any legitimate use (typically 1 per
  // session) and blocks a tight retry loop that would otherwise hammer the
  // streak RPC.
  const limit = await enforceRateLimit({
    request,
    action: "streak_touch",
    max: 12,
    windowSeconds: 60,
    supabase,
    userId: auth.user.id,
  });
  if (!limit.ok) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  const { data, error } = await supabase.rpc("touch_daily_streak");

  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    if (msg.includes("could not find the function") || msg.includes("not found")) {
      // Migration not applied yet — render the streak surface as "1" so the
      // UI degrades gracefully rather than showing an error to end users.
      return NextResponse.json({
        ok: true,
        streak: { current_streak: 1, longest_streak: 1, last_active_date: new Date().toISOString().slice(0, 10) },
        deprecatedFallback: true,
      });
    }
    return NextResponse.json({ ok: false, error: "Streak güncellenemedi." }, { status: 400 });
  }

  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ ok: true, streak: row ?? null });
}

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false }, { status: 401 });

  const { data, error } = await supabase
    .from("daily_streaks")
    .select("current_streak,longest_streak,last_active_date")
    .eq("user_id", auth.user.id)
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: true, streak: null, missing: true });
  }
  return NextResponse.json({ ok: true, streak: data ?? null });
}
