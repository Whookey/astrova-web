import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AstroNotification } from "@/lib/domain/astrova";

export async function getCurrentUserNotifications(): Promise<{
  signedIn: boolean;
  unreadCount: number;
  notifications: AstroNotification[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { signedIn: false, unreadCount: 0, notifications: [] };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { signedIn: false, unreadCount: 0, notifications: [] };
  }

  const [{ data, error: listError }, { count, error: countError }] = await Promise.all([
    supabase
      .from("notifications")
      .select(
        "id,user_id,kind,actor_id,target_type,target_id,body,read_at,created_at,actor:profiles!actor_id(username,display_name,avatar_url)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null),
  ]);

  if (listError || countError) {
    console.error("notification fetch failed", {
      scope: "queries_notifications",
      userId: user.id,
      listError: listError?.message ?? null,
      countError: countError?.message ?? null,
    });
    throw listError ?? countError;
  }

  const notifications = (data ?? []).map((row) => {
    const actor = row.actor as
      | {
          username?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
        }
      | null
      | undefined;

    return {
      id: String(row.id ?? ""),
      user_id: String(row.user_id ?? ""),
      kind: String(row.kind ?? ""),
      actor_id: (row.actor_id as string | null | undefined) ?? null,
      target_type: (row.target_type as string | null | undefined) ?? null,
      target_id: (row.target_id as string | null | undefined) ?? null,
      body: (row.body as string | null | undefined) ?? null,
      read_at: (row.read_at as string | null | undefined) ?? null,
      created_at: String(row.created_at ?? ""),
      actor: actor
        ? {
            username: actor.username ?? "unknown",
            display_name: actor.display_name ?? "Astrova kullanıcısı",
            avatar_url: actor.avatar_url ?? null,
          }
        : null,
    } satisfies AstroNotification;
  });

  return { signedIn: true, unreadCount: count ?? 0, notifications };
}
