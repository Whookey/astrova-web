import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Soft-delete a user's own post. Mirrors the admin path (sets is_deleted)
// rather than DELETE FROM so:
//   - audit trail is preserved
//   - existing reports/comments stay queryable for moderators
//   - feed queries already filter on is_deleted=false (see lib/queries/community)
//
// Auth: the post must belong to the caller. Admins use a separate route.
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  }

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  const limit = await enforceRateLimit({
    request: _request,
    action: "post_delete",
    max: 30,
    windowSeconds: 60 * 60,
    supabase,
    userId: auth.user.id,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Çok hızlı sildin. Birazdan tekrar dene." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, limit.retryAfterSeconds)) } },
    );
  }

  const { data: post, error: fetchError } = await supabase
    .from("posts")
    .select("id,user_id,room_zodiac_sign,is_deleted")
    .eq("id", postId)
    .limit(1)
    .maybeSingle();

  if (fetchError || !post) {
    return NextResponse.json({ error: "Gönderi bulunamadı." }, { status: 404 });
  }

  if (String(post.user_id) !== auth.user.id) {
    return NextResponse.json({ error: "Bu gönderiyi silme yetkin yok." }, { status: 403 });
  }

  if (post.is_deleted) {
    return NextResponse.json({ ok: true, alreadyDeleted: true });
  }

  const { error: updateError } = await supabase
    .from("posts")
    .update({ is_deleted: true })
    .eq("id", postId)
    .eq("user_id", auth.user.id);

  if (updateError) {
    console.error("post delete failed", {
      scope: "api_posts_delete",
      userId: auth.user.id,
      postId,
      error: updateError.message,
    });
    return NextResponse.json({ error: "Gönderi silinemedi." }, { status: 400 });
  }

  // Tag-based revalidation — see comment on revalidateTag("feed") in posts/route.
  // Falls back to no-op if the tag isn't wired yet on the read side.
  // Next.js 16 made the second arg required. `{ expire: 0 }` = invalidate
  // immediately (rather than scheduling a stale-while-revalidate refresh).
  const invalidateNow = { expire: 0 } as const;
  revalidateTag("feed", invalidateNow);
  revalidateTag(`post:${postId}`, invalidateNow);
  if (post.room_zodiac_sign) {
    revalidateTag(`room:${post.room_zodiac_sign}`, invalidateNow);
  }
  revalidateTag(`user-posts:${auth.user.id}`, invalidateNow);

  return NextResponse.json({ ok: true });
}
