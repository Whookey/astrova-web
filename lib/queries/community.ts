import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  AstroComment,
  AstroCommentPage,
  AstroFeedPage,
  AstroPost,
  ZodiacSign,
} from "@/lib/domain/astrova";
import { getProfilesByIds } from "./profiles";

type PostRow = Record<string, unknown>;

function mapPostRow(row: PostRow): AstroPost {
  return {
    id: String(row.id ?? ""),
    user_id: String(row.user_id ?? ""),
    body: String(row.body ?? ""),
    kind: String(row.kind ?? "text"),
    image_urls: Array.isArray(row.image_urls)
      ? row.image_urls.map((item) => String(item))
      : [],
    like_count: Number(row.like_count ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    liked_by_viewer: false,
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
    room_zodiac_sign: (row.room_zodiac_sign as string | null | undefined) ?? null,
    prompt_title: (row.prompt_title as string | null | undefined) ?? null,
    prompt_body: (row.prompt_body as string | null | undefined) ?? null,
    repost_of_id: (row.repost_of_id as string | null | undefined) ?? null,
  };
}

async function getCurrentViewerId() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, viewerId: null as string | null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    supabase,
    viewerId: user?.id ?? null,
  };
}

async function getLikedPostIdsForViewer(
  postIds: string[],
  viewerId: string | null,
) {
  const supabase = await createServerSupabaseClient();
  if (!supabase || !viewerId || postIds.length === 0) {
    return new Set<string>();
  }

  const { data } = await supabase
    .from("post_likes")
    .select("post_id")
    .eq("user_id", viewerId)
    .in("post_id", [...new Set(postIds)]);

  return new Set((data ?? []).map((row) => String(row.post_id ?? "")));
}

async function attachAuthors(posts: AstroPost[]) {
  const supabase = await createServerSupabaseClient();
  if (!supabase || posts.length === 0) {
    return posts;
  }

  const profiles = await getProfilesByIds(
    supabase,
    posts.map((post) => post.user_id),
  );

  return posts.map((post) => ({
    ...post,
    author: profiles.get(post.user_id) ?? null,
  }));
}

export async function getFeedPage({
  offset = 0,
  limit = 10,
  roomSign,
}: {
  offset?: number;
  limit?: number;
  roomSign?: ZodiacSign | null;
} = {}): Promise<AstroFeedPage> {
  const { supabase, viewerId } = await getCurrentViewerId();
  if (!supabase) {
    return {
      posts: [],
      hasMore: false,
      nextOffset: 0,
    };
  }

  let query = supabase
    .from("posts")
    .select(
      "id,user_id,body,kind,image_urls,like_count,comment_count,created_at,updated_at,room_zodiac_sign,prompt_title,prompt_body,repost_of_id",
    )
    .is("repost_of_id", null)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });

  if (roomSign) {
    query = query.eq("room_zodiac_sign", roomSign);
  }

  const { data } = await query.range(offset, offset + limit);

  const rawPosts = (data ?? []).map((row) => mapPostRow(row as PostRow));
  const hasMore = rawPosts.length > limit;
  const pagePosts = rawPosts.slice(0, limit);
  const pagePostIds = pagePosts.map((p) => p.id);

  // Fetch liked post IDs and author profiles in parallel — independent queries.
  const [likedIds, postsWithAuthors] = await Promise.all([
    getLikedPostIdsForViewer(pagePostIds, viewerId),
    attachAuthors(pagePosts),
  ]);

  const posts = postsWithAuthors.map((post) => ({
    ...post,
    liked_by_viewer: likedIds.has(post.id),
  }));

  return {
    posts,
    hasMore,
    nextOffset: offset + posts.length,
  };
}

export async function getExploreFeed(limit = 20): Promise<AstroPost[]> {
  const page = await getFeedPage({ offset: 0, limit });
  return page.posts;
}

export async function getPostById(postId: string): Promise<AstroPost | null> {
  const { supabase, viewerId } = await getCurrentViewerId();
  if (!supabase) {
    return null;
  }

  const { data } = await supabase
    .from("posts")
    .select(
      "id,user_id,body,kind,image_urls,like_count,comment_count,created_at,updated_at,room_zodiac_sign,prompt_title,prompt_body,repost_of_id",
    )
    .eq("id", postId)
    .eq("is_deleted", false)
    .limit(1)
    .maybeSingle();

  if (!data) {
    return null;
  }

  const userId = String(data.user_id ?? "");
  // Fetch author profile and liked status in parallel — independent queries.
  const [profiles, likedIds] = await Promise.all([
    getProfilesByIds(supabase, [userId]),
    getLikedPostIdsForViewer([postId], viewerId),
  ]);

  return {
    ...mapPostRow(data as PostRow),
    liked_by_viewer: likedIds.has(postId),
    author: profiles.get(userId) ?? null,
  };
}

export async function getCommentsForPost(
  postId: string,
  {
    offset = 0,
    limit = 40,
  }: {
    offset?: number;
    limit?: number;
  } = {},
): Promise<AstroCommentPage> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      comments: [],
      hasMore: false,
      nextOffset: 0,
    };
  }

  const { data } = await supabase
    .from("post_comments")
    .select("id,post_id,user_id,body,created_at,parent_id")
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .range(offset, offset + limit);

  const rows = (data ?? []).map((row) => ({
    id: String(row.id ?? ""),
    post_id: String(row.post_id ?? ""),
    user_id: String(row.user_id ?? ""),
    body: String(row.body ?? ""),
    created_at: String(row.created_at ?? ""),
    parent_id: (row.parent_id as string | null | undefined) ?? null,
  })) satisfies AstroComment[];

  const profiles = await getProfilesByIds(
    supabase,
    rows.map((comment) => comment.user_id),
  );

  const hasMore = rows.length > limit;
  const comments = rows.slice(0, limit).map((comment) => ({
    ...comment,
    author: profiles.get(comment.user_id) ?? null,
  }));

  return {
    comments,
    hasMore,
    nextOffset: offset + comments.length,
  };
}
