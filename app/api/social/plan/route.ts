import { apiFailure, apiSuccess } from "@/lib/api/response";
import { socialAutoApprove } from "@/lib/config/env";
import { isAuthorizedCronRequest } from "@/lib/social/cron-auth";
import { planDay } from "@/lib/social/planner";
import { enqueuePosts, SocialQueueUnavailableError } from "@/lib/social/queue";
import { getDateKey } from "@/lib/time/date-key";

// POST /api/social/plan — builds and queues a day's social schedule.
//
// Run once a day (e.g. 03:30 Istanbul). Idempotent: every planned post carries
// a stable dedupe key, so re-running for the same day inserts nothing new.
//
// Body (optional): { "date": "2026-08-17" } to plan a specific day.
export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  const body = (await request.json().catch(() => ({}))) as { date?: string };
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(body.date ?? "")
    ? (body.date as string)
    : getDateKey();

  const planned = planDay(dateKey);

  if (planned.length === 0) {
    return apiSuccess({
      dateKey,
      planned: 0,
      inserted: 0,
      note: "Hiçbir platform yapılandırılmamış. Kimlik bilgilerini ekleyince planlama başlar.",
    });
  }

  try {
    // Auto-approve publishes without review; otherwise posts wait as drafts in
    // /admin/social. Default is review-first, which is the safer starting mode.
    const { inserted, skipped } = await enqueuePosts(
      planned,
      socialAutoApprove ? "approved" : "draft",
    );

    return apiSuccess({
      dateKey,
      planned: planned.length,
      inserted,
      skipped,
      mode: socialAutoApprove ? "auto-approved" : "awaiting-review",
    });
  } catch (error) {
    if (error instanceof SocialQueueUnavailableError) {
      return apiFailure("CONFIG_ERROR", "SUPABASE_SERVICE_ROLE_KEY eksik.", 503);
    }
    console.error("social plan failed", {
      scope: "api_social_plan",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("PLAN_FAILED", "Planlama başarısız.", 500);
  }
}
