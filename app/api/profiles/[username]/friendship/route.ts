import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function loadFriendshipContext(username: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, user: null, profile: null };
  }

  const [{ data: authData }, { data: profile }] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("id,username")
      .eq("username", username.trim().toLowerCase())
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    supabase,
    user: authData.user,
    profile,
  };
}

async function refreshProfilePaths(username: string) {
  revalidatePath("/");
  revalidatePath("/topluluk");
  revalidatePath("/odalar");
  revalidatePath("/bildirimler");
  revalidatePath(`/u/${username}`);
}

async function createFriendNotification(args: {
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;
  userId: string;
  kind: string;
  actorId: string;
  targetId: string;
  body: string;
}) {
  const { error } = await args.supabase.from("notifications").insert({
    user_id: args.userId,
    kind: args.kind,
    actor_id: args.actorId,
    target_type: "profile",
    target_id: args.targetId,
    body: args.body,
  });

  if (error) {
    console.error("friend notification insert failed", error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ username: string }> },
) {
  const { username } = await context.params;
  const { supabase, user, profile } = await loadFriendshipContext(username);

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  if (!profile?.id) {
    return NextResponse.json({ error: "Profil bulunamadı." }, { status: 404 });
  }

  if (String(profile.id) === user.id) {
    return NextResponse.json({ error: "Kendine istek gönderemezsin." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as
    | { action?: "request" | "accept" | "decline" }
    | null;
  const action = body?.action ?? "request";

  const { data: existing } = await supabase
    .from("friendships")
    .select("id,requester_id,addressee_id,status")
    .or(
      `and(requester_id.eq.${user.id},addressee_id.eq.${profile.id}),and(requester_id.eq.${profile.id},addressee_id.eq.${user.id})`,
    )
    .limit(1)
    .maybeSingle();

  try {
    if (action === "request") {
      if (existing?.status === "accepted") {
        return NextResponse.json({ friendshipStatus: "friends" });
      }

      if (existing?.status === "pending") {
        const friendshipStatus =
          String(existing.requester_id) === user.id
            ? "outgoing_pending"
            : "incoming_pending";
        return NextResponse.json({ friendshipStatus });
      }

      const targetUserId = String(profile.id);
      const operation =
        existing?.status === "rejected"
          ? supabase
              .from("friendships")
              .update({
                requester_id: user.id,
                addressee_id: targetUserId,
                status: "pending",
                responded_at: null,
              })
              .eq("id", existing.id)
          : supabase.from("friendships").insert({
              requester_id: user.id,
              addressee_id: targetUserId,
              status: "pending",
            });

      const { error } = await operation;

      if (error) {
        throw error;
      }

      await createFriendNotification({
        supabase,
        userId: targetUserId,
        kind: "friend_request",
        actorId: user.id,
        targetId: targetUserId,
        body: "Sana arkadaşlık isteği gönderdi.",
      });

      await refreshProfilePaths(username);
      return NextResponse.json({ friendshipStatus: "outgoing_pending" });
    }

    if (!existing?.id || existing.status !== "pending") {
      return NextResponse.json({ error: "Yanıtlanacak aktif bir istek yok." }, { status: 404 });
    }

    if (String(existing.addressee_id) != user.id) {
      return NextResponse.json({ error: "Bu isteği yalnızca alıcı yanıtlayabilir." }, { status: 403 });
    }

    if (action === "accept") {
      const { error } = await supabase
        .from("friendships")
        .update({ status: "accepted", responded_at: new Date().toISOString() })
        .eq("id", existing.id);

      if (error) {
        throw error;
      }

      await createFriendNotification({
        supabase,
        userId: String(existing.requester_id),
        kind: "friend_accept",
        actorId: user.id,
        targetId: String(existing.requester_id),
        body: "Arkadaşlık isteğini kabul etti.",
      });

      await refreshProfilePaths(username);
      return NextResponse.json({ friendshipStatus: "friends" });
    }

    const { error } = await supabase.from("friendships").delete().eq("id", existing.id);
    if (error) {
      throw error;
    }

    await refreshProfilePaths(username);
    return NextResponse.json({ friendshipStatus: "none" });
  } catch (error) {
    console.error("friendship action failed", {
      scope: "api_profiles_friendship_post",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return NextResponse.json(
      { error: "Arkadaşlık işlemi tamamlanamadı." },
      { status: 400 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ username: string }> },
) {
  const { username } = await context.params;
  const { supabase, user, profile } = await loadFriendshipContext(username);

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  if (!profile?.id) {
    return NextResponse.json({ error: "Profil bulunamadı." }, { status: 404 });
  }

  try {
    const { error } = await supabase
      .from("friendships")
      .delete()
      .or(
        `and(requester_id.eq.${user.id},addressee_id.eq.${profile.id}),and(requester_id.eq.${profile.id},addressee_id.eq.${user.id})`,
      );

    if (error) {
      throw error;
    }

    await refreshProfilePaths(username);
    return NextResponse.json({ friendshipStatus: "none" });
  } catch (error) {
    console.error("friendship delete failed", {
      scope: "api_profiles_friendship_delete",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return NextResponse.json(
      { error: "Arkadaşlık kaldırılamadı." },
      { status: 400 },
    );
  }
}
