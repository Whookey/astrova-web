import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCommentsForPost } from "@/lib/queries/community";
import { commentPageSize } from "@/lib/social/validation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ postId: string; commentId: string }> },
) {
  const { postId, commentId } = await context.params;
  const supabase = await createServerSupabaseClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  try {
    const { error } = await supabase
      .from("post_comments")
      .delete()
      .eq("id", commentId)
      .eq("post_id", postId)
      .eq("user_id", user.id);

    if (error) {
      throw error;
    }

    const [{ data: post }, page] = await Promise.all([
      supabase
        .from("posts")
        .select("comment_count")
        .eq("id", postId)
        .limit(1)
        .maybeSingle(),
      getCommentsForPost(postId, { offset: 0, limit: commentPageSize }),
    ]);

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath(`/p/${postId}`);

    return NextResponse.json({
      comments: page.comments,
      hasMore: page.hasMore,
      nextOffset: page.nextOffset,
      commentCount: Number(post?.comment_count ?? page.comments.length),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Yorum silinemedi.",
      },
      { status: 400 },
    );
  }
}
