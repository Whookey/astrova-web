import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ users: [] }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ users: [] }, { status: 401 });

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();

  const { data: friendships } = await supabase
    .from("friendships")
    .select("requester_id,addressee_id")
    .eq("status", "accepted")
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
    .limit(200);

  const friendIds = Array.from(
    new Set(
      (friendships ?? []).map((row) =>
        row.requester_id === user.id ? String(row.addressee_id) : String(row.requester_id),
      ),
    ),
  ).filter(Boolean);

  if (friendIds.length === 0) return NextResponse.json({ users: [] });

  let query = supabase
    .from("profiles")
    .select("id,username,display_name,avatar_url,zodiac_sign,star_level")
    .in("id", friendIds)
    .limit(50);

  if (q.length > 0) {
    query = query.or(`username.ilike.%${q}%,display_name.ilike.%${q}%`);
  }

  const { data: users } = await query;
  return NextResponse.json({ users: users ?? [] });
}
