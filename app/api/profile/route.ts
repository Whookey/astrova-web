import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { validateAndSanitizeProfileInput } from "@/lib/profile/validation";

export async function PATCH(request: Request) {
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
    const body = (await request.json()) as {
      username?: string;
      displayName?: string;
      bio?: string;
      birthDate?: string;
    };

    const input = validateAndSanitizeProfileInput({
      username: body.username ?? "",
      displayName: body.displayName ?? "",
      bio: body.bio ?? "",
      birthDate: body.birthDate ?? "",
    });

    const { data: currentProfile, error: currentProfileError } = await supabase
      .from("profiles")
      .select("id,username,username_updated_at")
      .eq("id", user.id)
      .limit(1)
      .maybeSingle();

    if (currentProfileError) {
      throw currentProfileError;
    }

    if (!currentProfile) {
      return NextResponse.json({ error: "Profil bulunamadı." }, { status: 404 });
    }

    const currentUsername = String(currentProfile.username ?? "");
    let usernameUpdatedAt = currentProfile.username_updated_at as string | null | undefined;

    if (currentUsername !== input.username) {
      const lastUpdated = usernameUpdatedAt ? new Date(usernameUpdatedAt) : null;
      if (lastUpdated) {
        const nextAllowedAt = new Date(lastUpdated.getTime() + 14 * 24 * 60 * 60 * 1000);
        if (Date.now() < nextAllowedAt.getTime()) {
          return NextResponse.json(
            {
              error: "Kullanıcı adı yalnızca 14 günde bir değiştirilebilir.",
            },
            { status: 400 },
          );
        }
      }

      const { data: usernameConflict, error: usernameCheckError } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", input.username)
        .neq("id", user.id)
        .limit(1);

      if (usernameCheckError) {
        throw usernameCheckError;
      }

      if ((usernameConflict ?? []).length > 0) {
        return NextResponse.json(
          { error: "Bu kullanıcı adı zaten kullanılıyor." },
          { status: 409 },
        );
      }

      usernameUpdatedAt = new Date().toISOString();
    }

    const payload = {
      username: input.username,
      display_name: input.displayName,
      bio: input.bio,
      birth_date: input.birthDate,
      zodiac_sign: input.zodiacSign,
      username_updated_at: usernameUpdatedAt,
    };

    const { data: updatedProfile, error: updateError } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", user.id)
      .select(
        "id,username,display_name,birth_date,zodiac_sign,bio,avatar_url,xp_total,follower_count,following_count,created_at,updated_at,username_updated_at,daily_streak,cosmetic_unlocks",
      )
      .single();

    if (updateError) {
      throw updateError;
    }

    revalidatePath("/settings/profile");
    revalidatePath(`/u/${String(updatedProfile.username ?? input.username)}`);

    return NextResponse.json({ profile: updatedProfile });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Profil güncellenemedi.",
      },
      { status: 400 },
    );
  }
}
