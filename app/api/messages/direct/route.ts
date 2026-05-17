import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/safety/validation";
import { enforceRateLimit, rateLimitedResponse } from "@/lib/security/rate-limit";

function isMissingRelationError(error: { message?: string | null; code?: string | null } | null | undefined) {
  if (!error) return false;
  const message = String(error.message ?? "").toLowerCase();
  return (
    error.code === "PGRST205" ||
    message.includes("schema cache") ||
    message.includes("does not exist") ||
    message.includes("could not find the table")
  );
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Giriş yapmalısın." }, { status: 401 });

  // DM-init is the canonical spam surface (mass message requests). 20 new
  // conversations per user per hour: generous for legit social use, prohibitive
  // for spam.
  const limit = await enforceRateLimit({
    request,
    action: "dm_init",
    max: 20,
    windowSeconds: 60 * 60,
    supabase,
    userId: auth.user.id,
  });
  if (!limit.ok) {
    return rateLimitedResponse(limit.retryAfterSeconds);
  }

  const body = (await request.json().catch(() => ({}))) as { targetUserId?: string };
  const targetUserId = String(body.targetUserId ?? "").trim().toLowerCase();
  if (!isUuid(targetUserId) || targetUserId === auth.user.id) {
    return NextResponse.json({ error: "Bu kullanıcıya şu anda mesaj gönderemezsin." }, { status: 400 });
  }

  const blockCheck = await supabase.rpc("is_blocked_pair", {
    p_user_a: auth.user.id,
    p_user_b: targetUserId,
  });
  if (blockCheck.data === true) {
    return NextResponse.json({ error: "Bu kullanıcıya mesaj gönderemezsin." }, { status: 400 });
  }

  const { data: friendship } = await supabase
    .from("friendships")
    .select("id")
    .eq("status", "accepted")
    .or(`and(requester_id.eq.${auth.user.id},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${auth.user.id})`)
    .limit(1)
    .maybeSingle();

  const isFriend = Boolean(friendship?.id);
  const requestProbe = await supabase.from("message_requests").select("id", { head: true, count: "exact" }).limit(1);
  const requestsEnabled = !isMissingRelationError(requestProbe.error);

  if (!isFriend && !requestsEnabled) {
    return NextResponse.json(
      { error: "Şu anda yalnızca arkadaşlarınla mesajlaşabilirsin." },
      { status: 400 },
    );
  }

  const { data, error } = await supabase.rpc("create_direct_conversation", { p_other_user_id: targetUserId });
  if (error) return NextResponse.json({ error: "Bu kullanıcıya şu anda mesaj gönderemezsin." }, { status: 400 });

  const conversationId = String(data);

  if (!isFriend) {
    const { error: requestError } = await supabase.from("message_requests").upsert(
      {
        conversation_id: conversationId,
        requester_id: auth.user.id,
        recipient_id: targetUserId,
        status: "pending",
      },
      { onConflict: "conversation_id" },
    );

    if (requestError) {
      return NextResponse.json({ error: "Mesaj isteği şu anda başlatılamadı." }, { status: 400 });
    }

    const actorDisplay = String(auth.user.user_metadata?.display_name ?? auth.user.user_metadata?.username ?? "Bir kullanıcı");
    await supabase.from("notifications").insert({
      user_id: targetUserId,
      kind: "message_request",
      actor_id: auth.user.id,
      target_type: "message_request",
      target_id: conversationId,
      body: `${actorDisplay} sana mesaj isteği gönderdi.`,
    });
  }

  return NextResponse.json({ conversationId, pendingApproval: !isFriend });
}