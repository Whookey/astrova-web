import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getConversationMessages } from "@/lib/queries/messages";

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? 40);
  const before = url.searchParams.get("before") ?? undefined;
  const supabase = await createServerSupabaseClient();
  const messages = await getConversationMessages(conversationId, limit, before);
  let otherLastReadAt: string | null = null;

  if (supabase) {
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user) {
      const { data: otherParticipant } = await supabase
        .from("conversation_participants")
        .select("last_read_at")
        .eq("conversation_id", conversationId)
        .neq("user_id", auth.user.id)
        .limit(1)
        .maybeSingle();
      otherLastReadAt = (otherParticipant?.last_read_at as string | null | undefined) ?? null;
    }
  }

  return NextResponse.json({ messages, otherLastReadAt });
}

export async function POST(request: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Baglanti kurulamadi. Internetini kontrol edip tekrar dene." },
      { status: 503 },
    );
  }

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Giris yapmalisin." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    text?: string;
    clientMessageId?: string;
    messageType?: string;
    postId?: string | null;
  };

  const text = String(body.text ?? "").trim();
  const messageType = body.messageType === "post_share" ? "post_share" : "text";
  if (!text && messageType === "text") {
    return NextResponse.json({ error: "Mesaj gonderilemedi. Lutfen tekrar dene." }, { status: 400 });
  }

  const clientMessageId = body.clientMessageId ?? crypto.randomUUID();
  const { data, error } = await supabase.rpc("send_message_secure", {
    p_conversation_id: conversationId,
    p_body: text || "Paylasim gonderdi.",
    p_message_type: messageType,
    p_post_id: body.postId ?? null,
    p_client_message_id: clientMessageId,
    p_storage_path: null,
    p_media_mime_type: null,
  });

  if (error) {
    const { data: authDebug } = await supabase.rpc("debug_auth_context");
    const authCtx = Array.isArray(authDebug) ? authDebug[0] : authDebug;
    console.error("messages POST insert failed", {
      conversationId,
      userId: auth.user.id,
      error,
      authCtx,
    });
    return NextResponse.json(
      {
        error: `Mesaj gonderilemedi. (${error.code ?? "unknown"}${error.message ? `: ${error.message}` : ""}) [uid=${authCtx?.uid ?? "null"}, role=${authCtx?.role ?? "unknown"}]`,
      },
      { status: 400 },
    );
  }

  return NextResponse.json({
    message: {
      ...(Array.isArray(data) ? data[0] : data),
      sender: {
        id: auth.user.id,
        username: auth.user.user_metadata?.username ?? "kullanici",
        display_name: auth.user.user_metadata?.display_name ?? "Kullanici",
        avatar_url: auth.user.user_metadata?.avatar_url ?? null,
      },
    },
  });
}
