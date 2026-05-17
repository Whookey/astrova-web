import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// PATCH = edit body. DELETE = unsend.
//
// Both call SECURITY DEFINER RPCs (edit_message / unsend_message) added in
// migration 202605170100. The RPCs enforce ownership + edit window so the
// client never bypasses the rule by writing directly.

async function loadAuthorized(conversationId: string, messageId: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, user: null, found: false };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { supabase, user: null, found: false };

  const { data: row } = await supabase
    .from("messages")
    .select("id,conversation_id")
    .eq("id", messageId)
    .eq("conversation_id", conversationId)
    .limit(1)
    .maybeSingle();

  return { supabase, user: auth.user, found: Boolean(row) };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ conversationId: string; messageId: string }> },
) {
  const { conversationId, messageId } = await context.params;
  const { supabase, user, found } = await loadAuthorized(conversationId, messageId);
  if (!supabase) return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  if (!user) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  if (!found) return NextResponse.json({ error: "Mesaj bulunamadı." }, { status: 404 });

  const limit = await enforceRateLimit({
    request,
    action: "message_edit",
    max: 60,
    windowSeconds: 60 * 5,
    supabase,
    userId: user.id,
  });
  if (!limit.ok) {
    return NextResponse.json({ error: "Çok hızlı düzenledin." }, { status: 429 });
  }

  const body = (await request.json().catch(() => ({}))) as { body?: string };
  const text = String(body.body ?? "").trim();
  if (!text) {
    return NextResponse.json({ error: "Mesaj boş olamaz." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("edit_message", {
    p_message_id: messageId,
    p_body: text,
  });

  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    if (msg.includes("not_editable")) {
      return NextResponse.json(
        { error: "Bu mesaj artık düzenlenemez (15 dakika dolmuş)." },
        { status: 400 },
      );
    }
    if (msg.includes("invalid_body")) {
      return NextResponse.json({ error: "Mesaj uygun değil." }, { status: 400 });
    }
    if (msg.includes("could not find the function") || msg.includes("not found")) {
      return NextResponse.json(
        { error: "Düzenleme şu anda kullanılamıyor." },
        { status: 503 },
      );
    }
    console.error("message edit failed", { scope: "api_messages_edit", error: error.message });
    return NextResponse.json({ error: "Mesaj düzenlenemedi." }, { status: 400 });
  }

  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ message: row ?? null });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ conversationId: string; messageId: string }> },
) {
  const { conversationId, messageId } = await context.params;
  const { supabase, user, found } = await loadAuthorized(conversationId, messageId);
  if (!supabase) return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  if (!user) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  if (!found) return NextResponse.json({ error: "Mesaj bulunamadı." }, { status: 404 });

  const { error } = await supabase.rpc("unsend_message", { p_message_id: messageId });

  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    if (msg.includes("not_found_or_not_owner")) {
      return NextResponse.json({ error: "Bu mesajı silme yetkin yok." }, { status: 403 });
    }
    if (msg.includes("could not find the function")) {
      return NextResponse.json({ error: "Silme şu anda kullanılamıyor." }, { status: 503 });
    }
    console.error("message unsend failed", { scope: "api_messages_unsend", error: error.message });
    return NextResponse.json({ error: "Mesaj silinemedi." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
