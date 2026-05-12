import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function POST(_: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false }, { status: 401 });

  const [{ data, error }, heartbeat] = await Promise.all([
    supabase.rpc("mark_conversation_read", { p_conversation_id: conversationId }),
    supabase.rpc("touch_last_seen_secure"),
  ]);

  if (error) {
    const now = new Date().toISOString();
    const [participantUpdate, profileUpdate] = await Promise.all([
      supabase
        .from("conversation_participants")
        .update({ last_read_at: now })
        .eq("conversation_id", conversationId)
        .eq("user_id", auth.user.id),
      supabase.from("profiles").update({ last_seen_at: now }).eq("id", auth.user.id),
    ]);

    if (participantUpdate.error) {
      return NextResponse.json(
        { ok: false, error: error.message === "blocked_user" ? "Bu kullanıcıya mesaj gönderemezsin." : "Okundu bilgisi güncellenemedi." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      readAt: now,
      lastSeenAt: heartbeat.data ?? (profileUpdate.error ? null : now),
      fallback: true,
    });
  }

  return NextResponse.json({ ok: true, readAt: data ?? null, lastSeenAt: heartbeat.data ?? null });
}

