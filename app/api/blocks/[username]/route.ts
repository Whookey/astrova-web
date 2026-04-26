import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function loadBlockTarget(username: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, user: null, profile: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id,username")
    .eq("username", username.trim().toLowerCase())
    .limit(1)
    .maybeSingle();

  return { supabase, user, profile };
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ username: string }> },
) {
  const { username } = await context.params;
  const { supabase, user, profile } = await loadBlockTarget(username);

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  if (!profile?.id) {
    return NextResponse.json({ error: "Profil bulunamadı." }, { status: 404 });
  }

  if (profile.id === user.id) {
    return NextResponse.json({ error: "Kendini engelleyemezsin." }, { status: 400 });
  }

  try {
    try {
      const { error } = await supabase.rpc("block_user_secure", {
        p_blocked_id: String(profile.id),
      });
      if (error) {
        throw error;
      }
    } catch {
      const { error } = await supabase.from("user_moderation_actions").upsert({
        user_id: user.id,
        target_user_id: String(profile.id),
        action: "block",
      });
      if (error) {
        throw error;
      }
    }

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath("/notifications");
    revalidatePath("/settings/profile");
    revalidatePath(`/u/${username}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Engelleme işlemi tamamlanamadı.",
      },
      { status: 400 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ username: string }> },
) {
  const { username } = await context.params;
  const { supabase, user, profile } = await loadBlockTarget(username);

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  if (!profile?.id) {
    return NextResponse.json({ error: "Profil bulunamadı." }, { status: 404 });
  }

  try {
    try {
      const { error } = await supabase.rpc("unblock_user_secure", {
        p_blocked_id: String(profile.id),
      });
      if (error) {
        throw error;
      }
    } catch {
      const { error } = await supabase
        .from("user_moderation_actions")
        .delete()
        .eq("user_id", user.id)
        .eq("target_user_id", String(profile.id))
        .eq("action", "block");
      if (error) {
        throw error;
      }
    }

    revalidatePath("/settings/profile");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Engel kaldırılamadı.",
      },
      { status: 400 },
    );
  }
}
