import path from "node:path";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { assertAvatarFile } from "@/lib/profile/validation";

const extensionByMime: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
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
    const formData = await request.formData();
    const fileEntry = formData.get("avatar");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json({ error: "Profil fotoğrafı gerekli." }, { status: 400 });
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

    const { error: profileError } = await supabase
      .from("profiles")
      .update({ avatar_url: publicUrl })
      .eq("id", user.id);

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

    return NextResponse.json({ avatarUrl: publicUrl });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Profil fotoğrafı yüklenemedi.",
      },
      { status: 400 },
    );
  }
}
