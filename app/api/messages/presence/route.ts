import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false }, { status: 401 });

  const { data, error } = await supabase.rpc("touch_last_seen_secure");
  if (error) {
    const now = new Date().toISOString();
    const { error: fallbackError } = await supabase.from("profiles").update({ last_seen_at: now }).eq("id", auth.user.id);
    if (fallbackError) return NextResponse.json({ ok: false }, { status: 400 });
    return NextResponse.json({ ok: true, lastSeenAt: now, fallback: true });
  }

  return NextResponse.json({ ok: true, lastSeenAt: data ?? null });
}
