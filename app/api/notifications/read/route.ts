import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Uygulama bağlantısı şu anda kullanılamıyor." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Devam etmek için giriş yap." }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as
      | { notificationId?: string }
      | null;
    const now = new Date().toISOString();
    let query = supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", user.id)
      .is("read_at", null);

    const notificationId = String(body?.notificationId ?? "").trim();
    if (notificationId) {
      query = query.eq("id", notificationId);
    }

    const { error } = await query;
    if (error) {
      throw error;
    }

    revalidatePath("/notifications");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Bildirimler güncellenemedi.",
      },
      { status: 400 },
    );
  }
}
