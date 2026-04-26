import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { getFeedPage, getPostById } from "@/lib/queries/community";
import type { ZodiacSign } from "@/lib/domain/astrova";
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
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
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
    const roomSign = String(formData.get("roomSign") ?? "").trim().toLowerCase() || null;
    const promptTitle = String(formData.get("promptTitle") ?? "").trim() || null;
    const hasImage = imageEntry instanceof File && imageEntry.size > 0;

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
          warning = "Görsel yüklenemedi. Gönderin görselsiz paylaşıldı.";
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
      .select("id")
      .single();

    if (insertError || !insertedPost?.id) {
      throw new Error("POST_INSERT_FAILED");
    }

    await syncHashtagsForPost(String(insertedPost.id), postInput.body);

    const post = await getPostById(String(insertedPost.id));
    if (!post) {
      throw new Error("POST_FETCH_AFTER_CREATE_FAILED");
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
    console.error("post create failed", {
      scope: "api_posts_post",
      userId: user.id,
      error: rawMessage,
    });

    if (
      rawMessage.includes("500 karakter") ||
      rawMessage.includes("Boş gönderi") ||
      rawMessage.includes("between 1 and 500")
    ) {
      return apiFailure("INVALID_POST_BODY", "Paylaşım metnini kontrol et ve tekrar dene.", 400);
    }

    if (rawMessage.includes("8 MB") || rawMessage.includes("JPG, PNG veya WebP")) {
      return apiFailure("INVALID_IMAGE", rawMessage, 400);
    }

    if (rawMessage.includes("rate_limited")) {
      return apiFailure("RATE_LIMITED", "Çok hızlı paylaşım yaptın. Biraz sonra tekrar dene.", 429);
    }

    return apiFailure("POST_CREATE_FAILED", "Paylaşım gönderilemedi. Tekrar deneyebilirsin.", 400);
  }
}
