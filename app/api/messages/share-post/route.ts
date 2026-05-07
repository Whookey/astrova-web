import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Bağlantı kurulamadı." }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    postId?: string;
    targetUserId?: string;
    note?: string;
  };
  const postId = String(body.postId ?? "");
  const targetUserId = String(body.targetUserId ?? "");
  const note = String(body.note ?? "").trim();

  if (!postId || !targetUserId) {
    return NextResponse.json({ error: "Paylaşım gönderilemedi." }, { status: 400 });
  }

  const { data: post } = await supabase.from("posts").select("id").eq("id", postId).limit(1).maybeSingle();
  if (!post) {
    return NextResponse.json({ error: "Bu paylaşım artık görüntülenemiyor." }, { status: 404 });
  }

  const { data: conversationId, error: conversationError } = await supabase.rpc("create_direct_conversation", {
    p_other_user_id: targetUserId,
  });
  if (conversationError || !conversationId) {
    return NextResponse.json({ error: "Bu kullanıcıya şu anda mesaj gönderemezsin." }, { status: 400 });
  }

  const { error: insertError } = await supabase.from("messages").insert({
    conversation_id: String(conversationId),
    sender_id: user.id,
    body: note || "Bir paylaşım gönderdi.",
    message_type: "post_share",
    post_id: postId,
    client_message_id: crypto.randomUUID(),
  });

  if (insertError) {
    return NextResponse.json({ error: "Paylaşım gönderilemedi." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
