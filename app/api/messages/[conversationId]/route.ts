import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getConversationById, getConversationMessages, getOtherParticipantLastReadAt } from "@/lib/queries/messages";

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 30), 1), 60);
  const before = url.searchParams.get("before") ?? undefined;
  const supabase = await createServerSupabaseClient();

  if (supabase) {
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user) {
      await Promise.allSettled([
        supabase.rpc("mark_conversation_delivered", { p_conversation_id: conversationId }),
        supabase.rpc("touch_last_seen_secure"),
      ]);
    }
  }

  const [messages, otherLastReadAt, conversation] = await Promise.all([
    getConversationMessages(conversationId, limit + 1, before),
    getOtherParticipantLastReadAt(conversationId),
    getConversationById(conversationId),
  ]);

  const hasMore = messages.length > limit;
  return NextResponse.json({
    messages: hasMore ? messages.slice(1) : messages,
    hasMore,
    otherLastReadAt,
    conversation,
  });
}

export async function POST(request: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." },
      { status: 503 },
    );
  }

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Giriş yapmalısın." }, { status: 401 });
  }

  const conversation = await getConversationById(conversationId);
  if (!conversation) {
    return NextResponse.json({ error: "Bu kullanıcıya mesaj gönderemezsin." }, { status: 400 });
  }

  const blockCheck = await supabase.rpc("is_blocked_pair", {
    p_user_a: auth.user.id,
    p_user_b: conversation.other_user_id,
  });
  if (blockCheck.data === true) {
    return NextResponse.json({ error: "Bu kullanıcıya mesaj gönderemezsin." }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    text?: string;
    clientMessageId?: string;
    messageType?: string;
    postId?: string | null;
    replyToId?: string | null;
  };

  const text = String(body.text ?? "").trim();
  const messageType = body.messageType === "post_share" ? "post_share" : "text";
  if (!text && messageType === "text") {
    return NextResponse.json({ error: "Mesaj gönderilemedi. Tekrar dene." }, { status: 400 });
  }

  const clientMessageId = body.clientMessageId ?? crypto.randomUUID();
  const replyToId = body.replyToId ? String(body.replyToId) : null;

  // Try the new 8-arg signature first (with reply_to_id). If the DB only has
  // the legacy 7-arg signature (migration not yet applied), retry without
  // the reply pointer so the message still sends.
  let rpcResult = await supabase.rpc("send_message_secure", {
    p_conversation_id: conversationId,
    p_body: text || "Paylaşım gönderdi.",
    p_message_type: messageType,
    p_post_id: body.postId ?? null,
    p_client_message_id: clientMessageId,
    p_storage_path: null,
    p_media_mime_type: null,
    p_reply_to_id: replyToId,
  });

  if (rpcResult.error) {
    const msg = (rpcResult.error.message ?? "").toLowerCase();
    const isOverloadMissing =
      String((rpcResult.error as { code?: string }).code ?? "") === "PGRST202" ||
      msg.includes("could not find the function") ||
      msg.includes("no function matches");
    if (isOverloadMissing) {
      rpcResult = await supabase.rpc("send_message_secure", {
        p_conversation_id: conversationId,
        p_body: text || "Paylaşım gönderdi.",
        p_message_type: messageType,
        p_post_id: body.postId ?? null,
        p_client_message_id: clientMessageId,
        p_storage_path: null,
        p_media_mime_type: null,
      });
    }
  }

  const { data, error } = rpcResult;

  if (error) {
    return NextResponse.json(
      {
        error:
          error.message === "blocked_user"
            ? "Bu kullanıcıya mesaj gönderemezsin."
            : error.message === "request_not_accepted"
              ? "Bu mesaj isteğine yanıt verebilmek için önce isteği kabul etmelisin."
              : error.message === "invalid_reply_target"
                ? "Yanıtlanacak mesaj geçersiz."
                : "Mesaj gönderilemedi. Tekrar dene.",
      },
      { status: 400 },
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({
    message: {
      ...(row ?? {}),
      delivery: null,
      sender: {
        id: auth.user.id,
        username: auth.user.user_metadata?.username ?? "kullanici",
        display_name: auth.user.user_metadata?.display_name ?? "Kullanıcı",
        avatar_url: auth.user.user_metadata?.avatar_url ?? null,
      },
    },
  });
}