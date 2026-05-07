import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Sunucu baglantisi kurulamadi." }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Giris yapmalisin." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { targetUserId?: string };
  const targetUserId = String(body.targetUserId ?? "");
  if (!targetUserId) return NextResponse.json({ error: "Bu kullanıcıya şu anda mesaj gönderemezsin." }, { status: 400 });

  const { data, error } = await supabase.rpc("create_direct_conversation", { p_other_user_id: targetUserId });
  if (error) return NextResponse.json({ error: "Bu kullanıcıya şu anda mesaj gönderemezsin." }, { status: 400 });

  const conversationId = String(data);

  const { data: friendship } = await supabase
    .from("friendships")
    .select("id")
    .eq("status", "accepted")
    .or(`and(requester_id.eq.${auth.user.id},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${auth.user.id})`)
    .limit(1)
    .maybeSingle();

  const isFriend = Boolean(friendship?.id);

  if (!isFriend) {
    await supabase.from("message_requests").upsert(
      {
        conversation_id: conversationId,
        requester_id: auth.user.id,
        recipient_id: targetUserId,
        status: "pending",
      },
      { onConflict: "conversation_id" },
    );

    const actorDisplay = String(auth.user.user_metadata?.display_name ?? auth.user.user_metadata?.username ?? "Bir kullanıcı");
    await supabase.from("notifications").insert({
      user_id: targetUserId,
      kind: "message_request",
      actor_id: auth.user.id,
      target_type: "message_request",
      target_id: conversationId,
      body: `${actorDisplay} sana mesaj istegi gonderdi.`,
    });
  }

  return NextResponse.json({ conversationId, pendingApproval: !isFriend });
}

