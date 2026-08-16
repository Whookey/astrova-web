import { apiFailure, apiSuccess } from "@/lib/api/response";
import { socialPublishingEnabled } from "@/lib/config/env";
import { isAuthorizedCronRequest } from "@/lib/social/cron-auth";
import { runPublishCycle } from "@/lib/social/publisher";
import { SocialQueueUnavailableError } from "@/lib/social/queue";

// POST /api/social/publish — publishes any approved posts whose time has come.
//
// Run every 15–30 minutes. Claiming is atomic in Postgres, so overlapping runs
// are safe. Each cycle handles a small batch to stay inside function timeouts;
// anything left over goes out on the next run.
export const maxDuration = 300;

export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  if (!socialPublishingEnabled) {
    return apiSuccess({
      published: 0,
      note: "SOCIAL_PUBLISHING_ENABLED=true değil; hiçbir şey yayınlanmadı.",
    });
  }

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? "5");
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 10) : 5;

  try {
    const summary = await runPublishCycle(limit);
    return apiSuccess(summary);
  } catch (error) {
    if (error instanceof SocialQueueUnavailableError) {
      return apiFailure("CONFIG_ERROR", "SUPABASE_SERVICE_ROLE_KEY eksik.", 503);
    }
    console.error("social publish cycle failed", {
      scope: "api_social_publish",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("PUBLISH_FAILED", "Yayınlama başarısız.", 500);
  }
}
