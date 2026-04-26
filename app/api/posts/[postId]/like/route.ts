import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function loadPostContext(postId: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, user: null, post: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: post } = await supabase
    .from("posts")
    .select("id,user_id")
    .eq("id", postId)
    .limit(1)
    .maybeSingle();

  return {
    supabase,
    user,
    post,
  };
}

async function buildLikePayload(supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>, postId: string, viewerId: string) {
  const [{ data: post }, { data: likeRow }] = await Promise.all([
    supabase
      .from("posts")
      .select("id,like_count,comment_count,user_id")
      .eq("id", postId)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("post_likes")
      .select("post_id")
      .eq("post_id", postId)
      .eq("user_id", viewerId)
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    likeCount: Number(post?.like_count ?? 0),
    commentCount: Number(post?.comment_count ?? 0),
    likedByViewer: Boolean(likeRow?.post_id),
    authorId: String(post?.user_id ?? ""),
  };
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const { supabase, user, post } = await loadPostContext(postId);

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  if (!post) {
    return NextResponse.json({ error: "Gönderi bulunamadı." }, { status: 404 });
  }

  try {
    const { error: rateLimitError } = await supabase.rpc("assert_rate_limit", {
      p_action: "like",
      p_max: 120,
      p_window_seconds: 60,
    });
    if (rateLimitError) {
      throw rateLimitError;
    }

    const { error } = await supabase.from("post_likes").upsert(
      {
        post_id: postId,
        user_id: user.id,
      },
      { onConflict: "post_id,user_id", ignoreDuplicates: true },
    );

    if (error) {
      throw error;
    }

    const payload = await buildLikePayload(supabase, postId, user.id);
    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath(`/p/${postId}`);

    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Beğeni kaydedilemedi.",
      },
      { status: 400 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const { supabase, user, post } = await loadPostContext(postId);

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  if (!post) {
    return NextResponse.json({ error: "Gönderi bulunamadı." }, { status: 404 });
  }

  try {
    const { error } = await supabase
      .from("post_likes")
      .delete()
      .eq("post_id", postId)
      .eq("user_id", user.id);

    if (error) {
      throw error;
    }

    const payload = await buildLikePayload(supabase, postId, user.id);
    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath(`/p/${postId}`);

    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Beğeni kaldırılamadı.",
      },
      { status: 400 },
    );
  }
}
