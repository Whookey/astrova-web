import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Bağlantı kurulamadı." }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Giriş yapmalısın." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { action?: string; targetUserId?: string };
  const action = String(body.action ?? "");

  if (action === "hide") {
    const { error } = await supabase.from("user_hidden_conversations").upsert({
      user_id: user.id,
      conversation_id: conversationId,
    });
    if (error) return NextResponse.json({ error: "Sohbet temizlenemedi." }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === "block") {
    const targetUserId = String(body.targetUserId ?? "");
    if (!targetUserId) {
      return NextResponse.json({ error: "Kullanıcı engellenemedi." }, { status: 400 });
    }
    const { error } = await supabase.rpc("block_user_secure", { p_blocked_id: targetUserId });
    if (error) return NextResponse.json({ error: "Kullanıcı engellenemedi." }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
