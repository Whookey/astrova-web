import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Save / unsave a post for the current user. Backed by the saved_posts table
// added in migration 202605170100_premium_overhaul.sql. Saves are private to
// the user — the post author cannot see who saved their post (RLS enforces
// this; see migration).

async function loadContext() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, user: null };
  }
  const { data: auth } = await supabase.auth.getUser();
  return { supabase, user: auth.user };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const { supabase, user } = await loadContext();
  if (!supabase) return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  if (!user) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });

  const limit = await enforceRateLimit({
    request,
    action: "post_save",
    max: 300,
    windowSeconds: 60,
    supabase,
    userId: user.id,
  });
  if (!limit.ok) {
    return NextResponse.json({ error: "Çok hızlısın. Birazdan tekrar dene." }, { status: 429 });
  }

  const { error } = await supabase
    .from("saved_posts")
    .upsert({ user_id: user.id, post_id: postId }, { onConflict: "user_id,post_id", ignoreDuplicates: true });

  if (error) {
    // Most likely cause: saved_posts table doesn't exist yet (migration not
    // applied). Fail loudly so the operator knows.
    console.error("post save failed", { scope: "api_posts_save_post", error: error.message });
    return NextResponse.json({ error: "Kaydetme başarısız." }, { status: 400 });
  }

  revalidateTag(`saves:${user.id}`, { expire: 0 });
  return NextResponse.json({ ok: true, saved: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const { supabase, user } = await loadContext();
  if (!supabase) return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  if (!user) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });

  const { error } = await supabase
    .from("saved_posts")
    .delete()
    .eq("user_id", user.id)
    .eq("post_id", postId);

  if (error) {
    console.error("post unsave failed", { scope: "api_posts_save_delete", error: error.message });
    return NextResponse.json({ error: "Kaldırılamadı." }, { status: 400 });
  }

  revalidateTag(`saves:${user.id}`, { expire: 0 });
  return NextResponse.json({ ok: true, saved: false });
}
