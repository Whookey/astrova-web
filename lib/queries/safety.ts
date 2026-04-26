import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BlockedUser } from "@/lib/domain/astrova";

export async function getBlockedUsersForViewer(): Promise<BlockedUser[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return [];
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data: blocks } = await supabase
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", user.id)
    .order("created_at", { ascending: false });

  const blockedIds = (blocks ?? [])
    .map((row) => String(row.blocked_id ?? ""))
    .filter(Boolean);

  if (blockedIds.length === 0) {
    return [];
  }

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id,username,display_name,avatar_url")
    .in("id", blockedIds);

  const byId = new Map(
    (profiles ?? []).map((row) => [
      String(row.id ?? ""),
      {
        id: String(row.id ?? ""),
        username: String(row.username ?? "unknown"),
        display_name: String(row.display_name ?? "Astrova kullanıcısı"),
        avatar_url: (row.avatar_url as string | null | undefined) ?? null,
      } satisfies BlockedUser,
    ]),
  );

  return blockedIds
    .map((id) => byId.get(id))
    .filter((item): item is BlockedUser => Boolean(item));
}
