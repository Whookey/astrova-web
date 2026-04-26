import { revalidatePath } from "next/cache";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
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
    const body = (await request.json().catch(() => null)) as { notificationId?: string } | null;
    const now = new Date().toISOString();
    let query = supabase.from("notifications").update({ read_at: now }).eq("user_id", user.id).is("read_at", null);

    const notificationId = String(body?.notificationId ?? "").trim();
    if (notificationId) {
      query = query.eq("id", notificationId);
    }

    const { error } = await query;
    if (error) {
      throw error;
    }

    revalidatePath("/notifications");
    revalidatePath("/bildirimler");
    return apiSuccess({ ok: true });
  } catch (error) {
    console.error("notification read failed", {
      scope: "api_notifications_read",
      userId: user.id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("NOTIFICATIONS_UPDATE_FAILED", "Bildirimler güncellenemedi.", 400);
  }
}
