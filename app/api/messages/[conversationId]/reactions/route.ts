import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Add / remove an emoji reaction on a message. Backed by message_reactions
// (added in migration 202605170100_premium_overhaul.sql). The user can react
// to any message they can read — RLS on message_reactions defers to RLS on
// messages itself.
//
// Body shape:
//   POST   { messageId: string, emoji: string }
//   DELETE { messageId: string, emoji: string }

const MAX_EMOJI_BYTES = 16;

function isValidEmoji(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Cap byte length, not char count — emojis are multi-codepoint. UTF-8 bytes
  // are a stable upper bound. char_length(emoji) is also enforced server-side
  // by the message_reactions CHECK constraint.
  return new TextEncoder().encode(trimmed).length <= MAX_EMOJI_BYTES;
}

async function loadAuthorized(conversationId: string, messageId: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, user: null, message: null };

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { supabase, user: null, message: null };

  // Verify the message belongs to the conversation in the URL — prevents
  // crafting a request that reacts to a message in a different conversation
  // the user doesn't have access to. RLS would catch the read, but the
  // explicit check produces a clean 404 instead of a confusing empty row.
  const { data: message } = await supabase
    .from("messages")
    .select("id,conversation_id")
    .eq("id", messageId)
    .eq("conversation_id", conversationId)
    .limit(1)
    .maybeSingle();

  return { supabase, user: auth.user, message };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const { conversationId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { messageId?: string; emoji?: string };
  const messageId = String(body.messageId ?? "");
  const emoji = String(body.emoji ?? "").trim();

  if (!messageId || !isValidEmoji(emoji)) {
    return NextResponse.json({ error: "Geçersiz tepki." }, { status: 400 });
  }

  const { supabase, user, message } = await loadAuthorized(conversationId, messageId);
  if (!supabase) return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  if (!user) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  if (!message) return NextResponse.json({ error: "Mesaj bulunamadı." }, { status: 404 });

  const limit = await enforceRateLimit({
    request,
    action: "message_reaction",
    max: 60,
    windowSeconds: 60,
    supabase,
    userId: user.id,
  });
  if (!limit.ok) {
    return NextResponse.json({ error: "Çok hızlı tepki verdin." }, { status: 429 });
  }

  const { error } = await supabase
    .from("message_reactions")
    .upsert(
      { message_id: messageId, user_id: user.id, emoji },
      { onConflict: "message_id,user_id,emoji", ignoreDuplicates: true },
    );

  if (error) {
    console.error("reaction insert failed", {
      scope: "api_messages_reactions_post",
      error: error.message,
    });
    return NextResponse.json({ error: "Tepki eklenemedi." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const { conversationId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { messageId?: string; emoji?: string };
  const messageId = String(body.messageId ?? "");
  const emoji = String(body.emoji ?? "").trim();

  if (!messageId || !emoji) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const { supabase, user, message } = await loadAuthorized(conversationId, messageId);
  if (!supabase) return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  if (!user) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  if (!message) return NextResponse.json({ error: "Mesaj bulunamadı." }, { status: 404 });

  const { error } = await supabase
    .from("message_reactions")
    .delete()
    .eq("message_id", messageId)
    .eq("user_id", user.id)
    .eq("emoji", emoji);

  if (error) {
    return NextResponse.json({ error: "Tepki kaldırılamadı." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
