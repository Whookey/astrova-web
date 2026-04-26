import { apiFailure, apiSuccess } from "@/lib/api/response";
import { getFunctionUrl } from "@/lib/config/env";
import type { DailyHoroscopeAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { getDailyHoroscopeSummary } from "@/lib/queries/astrology";
import { getCurrentUserProfile } from "@/lib/queries/profiles";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getDateKey } from "@/lib/time/date-key";

const genericAnalysisError = "Analiz oluşturulamadı. Birazdan tekrar deneyebilirsin.";
const validSigns = new Set<ZodiacSign>([
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
]);

function buildFallbackAnalysis(sign: ZodiacSign): Pick<
  DailyHoroscopeAnalysis,
  "general" | "love" | "money" | "career" | "social" | "advice"
> {
  const toneBySign: Record<ZodiacSign, string> = {
    aries: "Bugün enerjin yüksek ama tempoyu dengede tutman iyi olur.",
    taurus: "Sakin ilerlediğinde kararların daha netleşecek.",
    gemini: "İletişim trafiğin artıyor, net ve kısa kalman işini kolaylaştırır.",
    cancer: "İç sesini dinlediğinde gün içinde doğru akışı bulursun.",
    leo: "Görünür olduğun alanlarda dikkat çekiyorsun, sakin özgüven yeterli.",
    virgo: "Detayları iyi yönetiyorsun, önceliklerini sade tutman günü rahatlatır.",
    libra: "İlişkilerde denge kurman bugün sana avantaj sağlayacak.",
    scorpio: "Odaklandığın konuda derinleşmek için uygun bir gün.",
    sagittarius: "Yeni bir plan veya fikir için iyi bir başlangıç enerjisi var.",
    capricorn: "Disiplinli kalman hedeflerini daha görünür hale getiriyor.",
    aquarius: "Özgün bakışınla yeni çözümler bulabileceğin bir gün.",
    pisces: "Yaratıcı sezgilerin güçleniyor, kendine küçük bir alan aç.",
  };

  return {
    general: toneBySign[sign],
    love: "İlişkilerde beklentini sade ifade etmek yanlış anlaşılmaları azaltır.",
    money: "Harcamalarda küçük bir plan yapmak günün sonunda rahatlatır.",
    career: "İş tarafında tek bir önceliğe odaklanman verimini artırır.",
    social: "Yakın çevrenle kısa ama samimi bir iletişim iyi gelebilir.",
    advice: "Kendine nazik ol ve bugün tek bir adımı tamamlamayı hedefle.",
  };
}

async function persistAnalysis(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  analysis: DailyHoroscopeAnalysis,
) {
  const { error } = await supabase.from("daily_horoscope_analyses").upsert(
    {
      user_id: analysis.user_id,
      date_key: analysis.date_key,
      zodiac_sign: analysis.zodiac_sign,
      analysis_type: analysis.analysis_type ?? "free",
      general: analysis.general,
      love: analysis.love,
      money: analysis.money,
      career: analysis.career,
      social: analysis.social,
      advice: analysis.advice,
      generated_at: analysis.generated_at,
      raw_content: JSON.stringify(analysis),
    },
    { onConflict: "user_id,date_key" },
  );

  if (error) {
    throw error;
  }
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const profile = await getCurrentUserProfile();

  if (!profile || !session?.access_token) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  const body = (await request.json().catch(() => null)) as { zodiacSign?: string } | null;
  const requestSign = String(body?.zodiacSign ?? "").trim().toLowerCase() as ZodiacSign;
  const zodiacSign = validSigns.has(requestSign) ? requestSign : profile.zodiac_sign;

  if (!validSigns.has(zodiacSign)) {
    return apiFailure("INVALID_ZODIAC", "Burç bilgisi eksik görünüyor.", 400);
  }

  const dateKey = getDateKey();
  const functionUrl = getFunctionUrl("generate-horoscope");
  const fallback = buildFallbackAnalysis(zodiacSign);

  try {
    let analysisPayload:
      | {
          user_id?: string;
          date_key?: string;
          zodiac_sign?: string;
          general?: string;
          love?: string;
          money?: string;
          career?: string;
          social?: string;
          advice?: string;
          generated_at?: string;
        }
      | null = null;

    if (functionUrl) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);

      try {
        const response = await fetch(functionUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            zodiac_sign: zodiacSign,
            date: dateKey,
            mode: "detailed",
          }),
          signal: controller.signal,
        });
        const payload = (await response.json().catch(() => null)) as
          | {
              error?: string;
              user_id?: string;
              date_key?: string;
              zodiac_sign?: string;
              general?: string;
              love?: string;
              money?: string;
              career?: string;
              social?: string;
              advice?: string;
              generated_at?: string;
            }
          | null;

        if (response.ok && payload?.general && payload.love && payload.money && payload.career && payload.social && payload.advice) {
          analysisPayload = payload;
        } else {
          console.error("analysis create failed", {
            scope: "analysis_api_function",
            userId: profile.id,
            status: response.status,
            reason: payload?.error ?? "invalid_payload",
          });
        }
      } finally {
        clearTimeout(timeout);
      }
    } else {
      console.error("analysis create failed", {
        scope: "analysis_function_url_missing",
        userId: profile.id,
      });
    }

    const summary = await getDailyHoroscopeSummary(zodiacSign);
    const analysis: DailyHoroscopeAnalysis = {
      user_id: String(analysisPayload?.user_id ?? profile.id),
      date_key: String(analysisPayload?.date_key ?? dateKey),
      zodiac_sign: (analysisPayload?.zodiac_sign as ZodiacSign | undefined) ?? zodiacSign,
      analysis_type: "free",
      general: String(analysisPayload?.general ?? summary?.short_summary ?? fallback.general),
      love: String(analysisPayload?.love ?? fallback.love),
      money: String(analysisPayload?.money ?? fallback.money),
      career: String(analysisPayload?.career ?? fallback.career),
      social: String(analysisPayload?.social ?? fallback.social),
      advice: String(analysisPayload?.advice ?? fallback.advice),
      generated_at: String(analysisPayload?.generated_at ?? new Date().toISOString()),
    };

    try {
      await persistAnalysis(supabase, analysis);
    } catch (persistError) {
      console.error("analysis create failed", {
        scope: "analysis_db_persist",
        userId: profile.id,
        error: persistError instanceof Error ? persistError.message : "unknown_error",
      });
    }

    return apiSuccess({ analysis });
  } catch (error) {
    console.error("analysis create failed", {
      scope: "analysis_route_unhandled",
      userId: profile.id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("ANALYSIS_CREATE_FAILED", genericAnalysisError, 500);
  }
}
