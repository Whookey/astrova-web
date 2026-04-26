import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { zodiacSigns, type AstroPost, type AstroProfile, type ZodiacSign } from "@/lib/domain/astrova";
import { getFeedPage, getPostById } from "@/lib/queries/community";
import {
  assertPostImageFile,
  extractHashtags,
  postPageSize,
  validateAndSanitizePostInput,
} from "@/lib/posts/validation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const extensionByMime: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type InsertedPostRow = {
  id: string;
  created_at: string;
};

const profileSelectColumns =
  "id,username,display_name,birth_date,zodiac_sign,bio,avatar_url,xp_total,follower_count,following_count";

function mapProfileRow(row: Record<string, unknown>): AstroProfile {
  return {
    id: String(row.id ?? ""),
    username: String(row.username ?? "astrova"),
    display_name: String(row.display_name ?? "Astrova kullanıcısı"),
    birth_date: (row.birth_date as string | null | undefined) ?? null,
    zodiac_sign: String(row.zodiac_sign ?? "leo") as AstroProfile["zodiac_sign"],
    bio: (row.bio as string | null | undefined) ?? null,
    avatar_url: (row.avatar_url as string | null | undefined) ?? null,
    xp_total: Number(row.xp_total ?? 0),
    follower_count: Number(row.follower_count ?? 0),
    following_count: Number(row.following_count ?? 0),
    friend_count: 0,
    total_stars: null,
    star_level: 1,
  };
}

async function syncHashtagsForPost(postId: string, body: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return;
  }

  const tags = [...new Set(extractHashtags(body))];
  await supabase.from("post_hashtags").delete().eq("post_id", postId);

  for (const tag of tags) {
    await supabase.from("hashtags").upsert({ tag }, { onConflict: "tag" });

    const { data: hashtagRow } = await supabase
      .from("hashtags")
      .select("id")
      .eq("tag", tag)
      .limit(1)
      .maybeSingle();

    if (!hashtagRow?.id) {
      continue;
    }

    await supabase.from("post_hashtags").upsert(
      {
        post_id: postId,
        hashtag_id: String(hashtagRow.id),
      },
      { onConflict: "post_id,hashtag_id" },
    );
  }
}

async function getAuthorById(userId: string): Promise<AstroProfile | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const { data } = await supabase
    .from("profiles")
    .select(profileSelectColumns)
    .eq("id", userId)
    .limit(1)
    .maybeSingle();

  if (!data) {
    return null;
  }

  return mapProfileRow(data as Record<string, unknown>);
}

async function buildFallbackPost(args: {
  insertedPost: InsertedPostRow;
  userId: string;
  body: string;
  kind: string;
  imageUrls: string[];
  roomSign: ZodiacSign | null;
  promptTitle: string | null;
}): Promise<AstroPost> {
  const author = await getAuthorById(args.userId);
  const createdAt = args.insertedPost.created_at || new Date().toISOString();

  return {
    id: args.insertedPost.id,
    user_id: args.userId,
    body: args.body.length > 0 ? args.body : " ",
    kind: args.kind,
    image_urls: args.imageUrls,
    like_count: 0,
    comment_count: 0,
    liked_by_viewer: false,
    created_at: createdAt,
    updated_at: createdAt,
    room_zodiac_sign: args.roomSign,
    prompt_title: args.promptTitle,
    prompt_body: null,
    repost_of_id: null,
    author,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const offset = Number(url.searchParams.get("offset") ?? "0");
  const limit = Number(url.searchParams.get("limit") ?? String(postPageSize));
  const roomSign = url.searchParams.get("roomSign");

  const page = await getFeedPage({
    offset: Number.isFinite(offset) && offset > 0 ? offset : 0,
    limit:
      Number.isFinite(limit) && limit > 0
        ? Math.min(limit, postPageSize)
        : postPageSize,
    roomSign: roomSign ? (roomSign as ZodiacSign) : null,
  });

  return apiSuccess(page);
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu an kullanılamıyor.", 503);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  try {
    try {
      const { error: rateLimitError } = await supabase.rpc("assert_rate_limit", {
        p_action: "create_post",
        p_max: 20,
        p_window_seconds: 60,
      });
      if (rateLimitError) {
        const message = rateLimitError.message?.toLowerCase() ?? "";
        const code = String((rateLimitError as { code?: string }).code ?? "");
        const ignorable =
          code === "42883" ||
          code === "PGRST202" ||
          message.includes("assert_rate_limit") ||
          message.includes("function") ||
          message.includes("not found");

        if (!ignorable) {
          throw rateLimitError;
        }
      }
    } catch (rateLimitError) {
      const message =
        rateLimitError instanceof Error ? rateLimitError.message.toLowerCase() : "";
      if (
        !message.includes("assert_rate_limit") &&
        !message.includes("function") &&
        !message.includes("not found")
      ) {
        throw rateLimitError;
      }
    }

    const formData = await request.formData();
    const bodyEntry = String(formData.get("content") ?? "");
    const imageEntry = formData.get("image");
    const roomSignValue = String(formData.get("roomSign") ?? "").trim().toLowerCase();
    const promptTitle = String(formData.get("promptTitle") ?? "").trim() || null;
    const hasImage = imageEntry instanceof File && imageEntry.size > 0;
    const roomSign = zodiacSigns.includes(roomSignValue as ZodiacSign)
      ? (roomSignValue as ZodiacSign)
      : null;

    const postInput = validateAndSanitizePostInput({
      body: bodyEntry,
      hasImage,
    });

    let imageUrls: string[] = [];
    let warning: string | null = null;

    if (imageEntry instanceof File && imageEntry.size > 0) {
      assertPostImageFile(imageEntry);

      const contentType = imageEntry.type;
      const fallbackExtension = extensionByMime[contentType];
      const originalExtension = path.extname(imageEntry.name).replace(".", "").toLowerCase();
      const extension = originalExtension || fallbackExtension || "jpg";
      const storagePath = `${user.id}/${Date.now()}-${randomUUID()}.${extension}`;
      const fileBytes = new Uint8Array(await imageEntry.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from("posts")
        .upload(storagePath, fileBytes, {
          upsert: false,
          contentType,
        });

      if (uploadError) {
        if (postInput.body.length > 0) {
          warning = "Görsel yüklenemedi. Metin paylaşıldı.";
        } else {
          throw uploadError;
        }
      } else {
        const {
          data: { publicUrl },
        } = supabase.storage.from("posts").getPublicUrl(storagePath);

        imageUrls = [publicUrl];
      }
    }

    const kind = imageUrls.length > 0 ? "image" : "text";
    const { data: insertedPost, error: insertError } = await supabase
      .from("posts")
      .insert({
        user_id: user.id,
        body: postInput.body.length > 0 ? postInput.body : " ",
        kind,
        image_urls: imageUrls,
        room_zodiac_sign: roomSign,
        prompt_title: promptTitle,
      })
      .select("id,created_at")
      .single();

    if (insertError || !insertedPost?.id) {
      throw insertError ?? new Error("POST_INSERT_FAILED");
    }

    try {
      await syncHashtagsForPost(String(insertedPost.id), postInput.body);
    } catch (syncError) {
      console.warn("post hashtag sync skipped", {
        scope: "api_posts_post_hashtag_sync",
        postId: String(insertedPost.id),
        error: syncError instanceof Error ? syncError.message : "unknown_error",
      });
    }

    let post = await getPostById(String(insertedPost.id));
    if (!post) {
      post = await buildFallbackPost({
        insertedPost: {
          id: String(insertedPost.id),
          created_at: String(insertedPost.created_at ?? ""),
        },
        userId: user.id,
        body: postInput.body,
        kind,
        imageUrls,
        roomSign,
        promptTitle,
      });
      warning = warning ?? "Paylaşımın yapıldı. Akış birazdan yenilenebilir.";
    }

    revalidatePath("/");
    revalidatePath("/topluluk");
    revalidatePath("/explore");
    revalidatePath("/odalar");
    if (roomSign) {
      revalidatePath(`/odalar/${roomSign}`);
    }
    revalidatePath(`/p/${post.id}`);
    if (post.author?.username) {
      revalidatePath(`/u/${post.author.username}`);
    }

    return apiSuccess({ post, warning }, 201);
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "unknown_error";
    const normalizedMessage = rawMessage.toLowerCase();

    console.error("post create failed", {
      scope: "api_posts_post",
      userId: user.id,
      error: rawMessage,
    });

    if (
      normalizedMessage.includes("500 karakter") ||
      normalizedMessage.includes("boş gönderi") ||
      normalizedMessage.includes("between 1 and 500")
    ) {
      return apiFailure("INVALID_POST_BODY", "Paylaşım metnini kontrol et.", 400);
    }

    if (
      normalizedMessage.includes("8 mb") ||
      normalizedMessage.includes("jpg, png veya webp") ||
      normalizedMessage.includes("invalid mime type")
    ) {
      return apiFailure("INVALID_IMAGE", "Görsel uygun değil. JPG, PNG veya WebP kullan.", 400);
    }

    if (normalizedMessage.includes("rate_limited")) {
      return apiFailure("RATE_LIMITED", "Çok hızlı paylaştın. Biraz sonra tekrar dene.", 429);
    }

    if (
      normalizedMessage.includes("row-level security") ||
      normalizedMessage.includes("permission denied") ||
      normalizedMessage.includes("not authorized")
    ) {
      return apiFailure("POST_PERMISSION_DENIED", "Paylaşım yapılamadı. Oturumu yenileyip tekrar dene.", 403);
    }

    return apiFailure("POST_CREATE_FAILED", "Paylaşım yapılamadı. Tekrar deneyebilirsin.", 400);
  }
}

