import path from "node:path";
import { revalidatePath } from "next/cache";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { assertAvatarFile } from "@/lib/profile/validation";
import { enforceRateLimit } from "@/lib/security/rate-limit";

const extensionByMime: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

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

  // Uploads consume storage + bandwidth. 10 avatar changes per hour per user
  // is generous for legit use, prohibitive for storage-fill abuse.
  const limit = await enforceRateLimit({
    request,
    action: "avatar_upload",
    max: 10,
    windowSeconds: 60 * 60,
    supabase,
    userId: user.id,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok hızlı yükledin. Birazdan tekrar dene.", 429);
  }

  try {
    const formData = await request.formData();
    const fileEntry = formData.get("avatar");

    if (!(fileEntry instanceof File)) {
      return apiFailure("AVATAR_REQUIRED", "Profil fotoğrafı seçmelisin.", 400);
    }

    assertAvatarFile(fileEntry);

    const contentType = fileEntry.type;
    const fallbackExtension = extensionByMime[contentType];
    const originalExtension = path.extname(fileEntry.name).replace(".", "").toLowerCase();
    const extension = originalExtension || fallbackExtension || "jpg";
    const storagePath = `${user.id}/avatar.${extension}`;
    const fileBytes = new Uint8Array(await fileEntry.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(storagePath, fileBytes, {
        upsert: true,
        contentType,
      });

    if (uploadError) {
      throw uploadError;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("avatars").getPublicUrl(storagePath);

    const { error: profileError } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", user.id);

    if (profileError) {
      throw profileError;
    }

    const { data: refreshedProfile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .limit(1)
      .maybeSingle();

    revalidatePath("/settings/profile");
    if (refreshedProfile?.username) {
      revalidatePath(`/u/${String(refreshedProfile.username)}`);
    }

    return apiSuccess({ avatarUrl: publicUrl });
  } catch (error) {
    console.error("avatar upload failed", {
      scope: "api_profile_avatar_post",
      userId: user.id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("AVATAR_UPLOAD_FAILED", "Profil fotoğrafı yüklenemedi. Tekrar deneyebilirsin.", 400);
  }
}
