import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getProfilesByIds } from "@/lib/queries/profiles";

export async function GET(
  _request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const supabase = await createServerSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ error: "Supabase istemci ayarları eksik." }, { status: 503 });
  }

  const { data, error } = await supabase
    .from("post_likes")
    .select("user_id,created_at")
    .eq("post_id", postId)
    .order("created_at", { ascending: false })
    .limit(80);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const userIds = (data ?? []).map((row) => String(row.user_id ?? "")).filter(Boolean);
  const profilesById = await getProfilesByIds(supabase, userIds);
  const users = userIds
    .map((id) => profilesById.get(id))
    .filter((profile): profile is NonNullable<typeof profile> => Boolean(profile))
    .map((profile) => ({
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
      zodiac_sign: profile.zodiac_sign,
      star_level: profile.star_level,
    }));

  return NextResponse.json({ users });
}
