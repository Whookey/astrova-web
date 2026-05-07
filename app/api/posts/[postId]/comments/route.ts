import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCommentsForPost } from "@/lib/queries/community";
import { commentPageSize, validateAndSanitizeCommentBody } from "@/lib/social/validation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const url = new URL(request.url);
  const offset = Number(url.searchParams.get("offset") ?? "0");
  const page = await getCommentsForPost(postId, {
    offset: Number.isFinite(offset) && offset > 0 ? offset : 0,
    limit: commentPageSize,
  });

  return NextResponse.json(page);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ postId: string }> },
) {
  const { postId } = await context.params;
  const supabase = await createServerSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ error: "Sunucu bağlantısı kurulamadı." }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { body?: string; parentId?: string | null };
    const sanitizedBody = validateAndSanitizeCommentBody(body.body ?? "");
    const parentId = body.parentId ? String(body.parentId) : null;

    const { error: rateLimitError } = await supabase.rpc("assert_rate_limit", {
      p_action: "comment",
      p_max: 120,
      p_window_seconds: 60,
    });
    if (rateLimitError) throw rateLimitError;

    if (parentId) {
      const { data: parent, error: parentError } = await supabase
        .from("post_comments")
        .select("id,post_id")
        .eq("id", parentId)
        .eq("post_id", postId)
        .limit(1)
        .maybeSingle();
      if (parentError || !parent) {
        throw parentError ?? new Error("Yanıtlanacak yorum bulunamadı.");
      }
    }

    const { data: insertedComment, error } = await supabase
      .from("post_comments")
      .insert({
        post_id: postId,
        user_id: user.id,
        body: sanitizedBody,
        parent_id: parentId,
      })
      .select("id")
      .single();

    if (error || !insertedComment?.id) {
      throw error ?? new Error("Yorum oluşturulamadı.");
    }

    const [{ data: post }, page] = await Promise.all([
      supabase.from("posts").select("comment_count").eq("id", postId).limit(1).maybeSingle(),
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
      { error: error instanceof Error ? error.message : "Yorum paylaşılamadı." },
      { status: 400 },
    );
  }
}
