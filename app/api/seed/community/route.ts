import { apiFailure, apiSuccess } from "@/lib/api/response";
import { communitySeedingEnabled } from "@/lib/config/env";
import { isAuthorizedCronRequest } from "@/lib/social/cron-auth";
import { planSeedPosts } from "@/lib/seeding/content";
import { runCommunitySeeding, SeedingUnavailableError } from "@/lib/seeding/runner";
import { getDateKey } from "@/lib/time/date-key";

// POST /api/seed/community — inserts the day's seeded posts whose slot has come.
//
// Run hourly. Every insert is guarded by seed_log, so repeated or overlapping
// calls are harmless.
export const maxDuration = 120;

export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  // ?dryRun=1 returns exactly what would be written, without touching the
  // database. Lets you read a day's copy before switching seeding on, and works
  // even before the migration has been applied.
  const url = new URL(request.url);
  if (url.searchParams.get("dryRun") === "1") {
    const dateKey = url.searchParams.get("date") ?? getDateKey();
    const plan = planSeedPosts(dateKey);
    return apiSuccess({ dryRun: true, dateKey, ...plan });
  }

  if (!communitySeedingEnabled) {
    return apiSuccess({
      inserted: 0,
      note: "COMMUNITY_SEEDING_ENABLED=true değil; hiçbir içerik üretilmedi.",
    });
  }

  try {
    return apiSuccess(await runCommunitySeeding());
  } catch (error) {
    if (error instanceof SeedingUnavailableError) {
      return apiFailure("CONFIG_ERROR", "SUPABASE_SERVICE_ROLE_KEY eksik.", 503);
    }
    console.error("community seeding failed", {
      scope: "api_seed_community",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("SEEDING_FAILED", "İçerik üretimi başarısız.", 500);
  }
}
