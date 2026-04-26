import { apiFailure, apiSuccess } from "@/lib/api/response";
import { getCurrentUserNotifications } from "@/lib/queries/notifications";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limitParam = Number(url.searchParams.get("limit") ?? "8");
  const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(20, limitParam)) : 8;

  try {
    const payload = await getCurrentUserNotifications();

    if (!payload.signedIn) {
      return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
    }

    return apiSuccess({
      signedIn: true,
      unreadCount: payload.unreadCount,
      notifications: payload.notifications.slice(0, limit),
    });
  } catch (error) {
    console.error("notification fetch failed", {
      scope: "api_notifications_get",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("NOTIFICATIONS_FETCH_FAILED", "Bildirimler yüklenemedi.", 400);
  }
}
