import { getTodayZodiacAnalyses } from "@/lib/queries/astrology";
import { apiSuccess } from "@/lib/api/response";

export const dynamic = "force-dynamic";

// GET /api/analiz — returns today's analyses for all 12 zodiac signs.
// No auth required; analyses are shared/public within the app.
export async function GET() {
  const analyses = await getTodayZodiacAnalyses();
  return apiSuccess({ analyses, date: new Date().toISOString() });
}
