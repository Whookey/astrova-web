import { apiFailure, apiSuccess } from "@/lib/api/response";
import { zodiacSigns } from "@/lib/domain/astrova";
import { indexNowEnabled, submitUrlsToIndexNow } from "@/lib/seo/indexnow";
import { isAuthorizedCronRequest } from "@/lib/social/cron-auth";

// POST /api/seo/ping — tells IndexNow that today's pages changed.
//
// Run once a day, shortly after the daily content rolls over. Only the pages
// whose content actually changes daily are submitted; spamming the whole
// sitemap every day is the kind of thing that gets a host de-prioritised.
export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  if (!indexNowEnabled) {
    return apiSuccess({ submitted: 0, note: "INDEXNOW_KEY tanımlı değil." });
  }

  const paths = [
    "/",
    "/horoscope",
    "/feed.xml",
    ...zodiacSigns.map((sign) => `/horoscope/daily/${sign}`),
  ];

  const ok = await submitUrlsToIndexNow(paths);

  return apiSuccess({ submitted: ok ? paths.length : 0, ok });
}
