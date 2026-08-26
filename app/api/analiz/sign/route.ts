import { apiFailure, apiSuccess } from "@/lib/api/response";
import { openaiApiKey } from "@/lib/config/env";
import type { ZodiacDailyAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { zodiacSigns } from "@/lib/domain/astrova";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getDateKey } from "@/lib/time/date-key";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const VALID_SIGNS = new Set<ZodiacSign>(zodiacSigns);

const SELECT =
  "id,date_key,zodiac_sign,energy,love,career,social,mood,advice,lucky_color,lucky_time,lucky_number,compatible_sign,generated_at";

const SIGN_TR: Record<ZodiacSign, string> = {
  aries: "Koç", taurus: "Boğa", gemini: "İkizler", cancer: "Yengeç",
  leo: "Aslan", virgo: "Başak", libra: "Terazi", scorpio: "Akrep",
  sagittarius: "Yay", capricorn: "Oğlak", aquarius: "Kova", pisces: "Balık",
};

const COSMIC_THEMES = [
  "Mars etkisiyle cesaret ve eylem enerjisi hâkim",
  "Venüs etkisiyle güzellik, sevgi ve estetik ön planda",
  "Merkür etkisiyle düşünce, iletişim ve zekâ aktif",
  "Ay etkisiyle duygusallık, sezgi ve iç ses güçlü",
  "Jüpiter etkisiyle genişleme, bereket ve optimizm yüksek",
  "Satürn etkisiyle sorumluluk, disiplin ve sabır gerekli",
  "Uranüs etkisiyle beklenmedik değişimler ve yenilik kapıda",
  "Neptün etkisiyle hayal gücü, ruh ve sezgi derinleşiyor",
  "Güneş etkisiyle kimlik, özgüven ve yaratıcılık parlıyor",
  "Plüton etkisiyle dönüşüm, güç ve derinlik çağrısı var",
  "Ay-Jüpiter açısıyla duygusal bereket ve genişleme dönemi",
  "Venüs-Mars gerilimiyle tutku ve dinamizm fırsatı doğuyor",
];

const WEEKDAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
// Guards against the model leaking its own scaffolding into the horoscope text.
// Matched on word boundaries, not as substrings: the old substring check
// rejected any output containing "terapi" (because of "api") or "modelleme"
// (because of "model") and sent the user a 503 for perfectly good copy.
const BANNED = ["yapay zeka", "chatgpt", "openai", "anthropic", "json", "prompt", "model", "api"];
const BANNED_PATTERN = new RegExp(
  `(?:^|[^\\p{L}])(?:${BANNED.map((word) => word.replace(/\s+/g, "\\s+")).join("|")})(?:[^\\p{L}]|$)`,
  "iu",
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseRow(row: Record<string, unknown>): ZodiacDailyAnalysis | null {
  const energy  = String(row.energy  ?? "").trim();
  const love    = String(row.love    ?? "").trim();
  const career  = String(row.career  ?? "").trim();
  const social  = String(row.social  ?? "").trim();
  const mood    = String(row.mood    ?? "").trim();
  const advice  = String(row.advice  ?? "").trim();
  if (!energy || !love || !career || !social || !mood || !advice) return null;

  return {
    id: String(row.id ?? ""),
    date_key: String(row.date_key ?? ""),
    zodiac_sign: row.zodiac_sign as ZodiacSign,
    energy, love, career, social, mood, advice,
    lucky_color:     typeof row.lucky_color    === "string" ? row.lucky_color    : undefined,
    lucky_time:      typeof row.lucky_time     === "string" ? row.lucky_time     : undefined,
    lucky_number:    typeof row.lucky_number   === "string" ? row.lucky_number   : undefined,
    compatible_sign: typeof row.compatible_sign === "string" ? row.compatible_sign : undefined,
    generated_at: String(row.generated_at ?? new Date().toISOString()),
  };
}

type AnalysisContent = {
  energy: string; love: string; career: string;
  social: string; mood: string; advice: string;
  lucky_color: string; lucky_time: string;
  lucky_number: string; compatible_sign: string;
};

function validateContent(obj: Record<string, unknown>): AnalysisContent | null {
  const fields: Array<keyof AnalysisContent> = ["energy","love","career","social","mood","advice"];
  for (const f of fields) {
    if (typeof obj[f] !== "string" || (obj[f] as string).trim().length < 10) return null;
  }
  const allText = Object.values(obj).join(" ");
  if (BANNED_PATTERN.test(allText)) return null;

  return {
    energy:         String(obj.energy  ?? "").trim(),
    love:           String(obj.love    ?? "").trim(),
    career:         String(obj.career  ?? "").trim(),
    social:         String(obj.social  ?? "").trim(),
    mood:           String(obj.mood    ?? "").trim(),
    advice:         String(obj.advice  ?? "").trim(),
    lucky_color:    String(obj.lucky_color    ?? "Mor").trim(),
    lucky_time:     String(obj.lucky_time     ?? "14:00 - 16:00").trim(),
    lucky_number:   String(obj.lucky_number   ?? "7").trim(),
    compatible_sign: String(obj.compatible_sign ?? "").trim(),
  };
}

function parseAiJson(text: string): Record<string, unknown> | null {
  try {
    const clean = text.replace(/^```json\s*/i, "").replace(/\s*```$/i, "").trim();
    return JSON.parse(clean) as Record<string, unknown>;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try { return JSON.parse(match[0]) as Record<string, unknown>; } catch { return null; }
  }
}

async function generateWithOpenAI(sign: ZodiacSign, dateKey: string): Promise<AnalysisContent> {
  const signTr   = SIGN_TR[sign];
  const date     = new Date(dateKey + "T00:00:00");
  const weekday  = WEEKDAYS[date.getDay()];
  const themeIdx = (date.getDate() * 7 + date.getMonth() * 31) % COSMIC_THEMES.length;
  const theme    = COSMIC_THEMES[themeIdx];

  const systemPrompt =
    `Sen Astrova'nın kıdemli astroloji editörüsün. Milyonlarca Türk kullanıcı için günlük burç yorumları yazıyorsun.\n\n` +
    `YAZIM KURALLARI:\n` +
    `• Doğal, akıcı Türkçe — çeviri hissi vermemeli\n` +
    `• Okuyucuyla doğrudan konuş: "bugün sende", "fark edeceksin", "sana düşen"\n` +
    `• Her bölüm güçlü ve özgün bir cümleyle açılsın\n` +
    `• Klişelerden kaçın: "yıldızlar gülümsüyor", "harika fırsatlar kapıda"\n` +
    `• Her alan 2-3 cümle, advice 1-2 cümle\n` +
    `• ${signTr} burcunun karakterine özgün içerik üret\n` +
    `• Premium ton: samimi, modern, derinlikli`;

  const userPrompt =
    `${signTr} burcu için ${weekday} günlük astroloji yorumu.\n` +
    `Tarih: ${dateKey}\nGünün kozmik etkisi: ${theme}\n\n` +
    `Sadece JSON döndür:\n` +
    `{\n` +
    `  "energy": "Günün enerjisi (2-3 cümle)",\n` +
    `  "love": "Aşk ve ilişkiler (2-3 cümle)",\n` +
    `  "career": "Kariyer ve iş (2-3 cümle)",\n` +
    `  "social": "Sosyal hayat (2-3 cümle)",\n` +
    `  "mood": "İç dünya ve ruh hali (2-3 cümle)",\n` +
    `  "advice": "Günlük somut tavsiye (1-2 cümle)",\n` +
    `  "lucky_color": "Tek renk adı",\n` +
    `  "lucky_time": "Örn: 14:00 - 17:00",\n` +
    `  "lucky_number": "Tek sayı",\n` +
    `  "compatible_sign": "Türkçe burç adı"\n` +
    `}`;

  const models = ["gpt-4.1-mini", "gpt-4o-mini"];

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.88,
          max_tokens: 900,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: attempt === 1
                ? `Sadece geçerli JSON döndür. ${userPrompt}`
                : userPrompt,
            },
          ],
        }),
        signal: AbortSignal.timeout(28_000),
      });

      if (!res.ok) continue;

      const data = await res.json() as { choices?: Array<{ message: { content: string } }> };
      const text = data?.choices?.[0]?.message?.content ?? "";
      const obj  = parseAiJson(text);
      if (!obj) continue;

      const content = validateContent(obj);
      if (content) return content;
    }
  }

  throw new Error("openai_generation_failed");
}

// ---------------------------------------------------------------------------
// POST /api/analiz/sign
// On-demand lazy generation: DB cache → OpenAI → save → return.
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return apiFailure("SERVICE_UNAVAILABLE", "Servis kullanılamıyor.", 503);

  // Use getUser() (revalidates the JWT against the auth server) rather than
  // getSession() (trusts the cookie as-is) for this authorization decision —
  // matches every other authenticated route in the app.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  const body = (await request.json().catch(() => null)) as { sign?: string } | null;
  const sign = ((body?.sign ?? "").toLowerCase().trim()) as ZodiacSign;
  if (!VALID_SIGNS.has(sign)) {
    return apiFailure("INVALID_SIGN", "Geçersiz burç.", 400);
  }

  // On a cold cache this endpoint calls OpenAI (paid). Cap per-user so a
  // signed-in client can't force repeated generations before the daily cron /
  // cache fills in. Cache hits — the common case — stay well under this.
  const limit = await enforceRateLimit({
    request,
    action: "ai_analysis",
    max: 20,
    windowSeconds: 10 * 60,
    supabase,
    userId: user.id,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok hızlı denedin. Birazdan tekrar dene.", 429);
  }

  const dateKey = getDateKey();

  // 1. Serve from DB cache if today's analysis already exists
  const { data: existing } = await supabase
    .from("zodiac_daily_analyses")
    .select(SELECT)
    .eq("date_key", dateKey)
    .eq("zodiac_sign", sign)
    .limit(1)
    .maybeSingle();

  if (existing) {
    const parsed = parseRow(existing as unknown as Record<string, unknown>);
    if (parsed) return apiSuccess({ analysis: parsed, source: "existing" as const });
  }

  // 2. Generate with OpenAI directly (no edge function needed)
  if (!openaiApiKey) {
    return apiFailure("CONFIG_ERROR", "OPENAI_API_KEY ortam değişkeni eksik.", 503);
  }

  try {
    const content = await generateWithOpenAI(sign, dateKey);

    // 3. Save to DB via service role (bypasses RLS)
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin.from("zodiac_daily_analyses").upsert(
        {
          date_key:        dateKey,
          zodiac_sign:     sign,
          energy:          content.energy,
          love:            content.love,
          career:          content.career,
          social:          content.social,
          mood:            content.mood,
          advice:          content.advice,
          lucky_color:     content.lucky_color  || null,
          lucky_time:      content.lucky_time   || null,
          lucky_number:    content.lucky_number || null,
          compatible_sign: content.compatible_sign || null,
          model:           "gpt-4.1-mini",
          prompt_version:  "v2",
          generated_at:    new Date().toISOString(),
        },
        { onConflict: "date_key,zodiac_sign" },
      );
    }

    // 4. Fetch fresh row so IDs/timestamps are correct
    const { data: fresh } = await supabase
      .from("zodiac_daily_analyses")
      .select(SELECT)
      .eq("date_key", dateKey)
      .eq("zodiac_sign", sign)
      .limit(1)
      .maybeSingle();

    const analysis = fresh
      ? (parseRow(fresh as unknown as Record<string, unknown>) ?? buildAnalysis(content, sign, dateKey))
      : buildAnalysis(content, sign, dateKey);

    return apiSuccess({ analysis, source: "generated" as const });

  } catch (err) {
    const isTimeout = err instanceof Error &&
      (err.name === "AbortError" || err.name === "TimeoutError");
    console.error("[analiz/sign]", { sign, error: err instanceof Error ? err.message : "unknown" });
    return apiFailure(
      isTimeout ? "TIMEOUT" : "GENERATION_FAILED",
      isTimeout
        ? "Analiz hazırlanırken zaman aşıldı. Tekrar dene."
        : "Analiz şu an hazırlanamıyor. Tekrar dene.",
      isTimeout ? 504 : 503,
    );
  }
}

// Fallback builder when fresh DB read fails after insert
function buildAnalysis(c: AnalysisContent, sign: ZodiacSign, dateKey: string): ZodiacDailyAnalysis {
  return {
    id: crypto.randomUUID(),
    date_key: dateKey,
    zodiac_sign: sign,
    energy:  c.energy,
    love:    c.love,
    career:  c.career,
    social:  c.social,
    mood:    c.mood,
    advice:  c.advice,
    lucky_color:     c.lucky_color     || undefined,
    lucky_time:      c.lucky_time      || undefined,
    lucky_number:    c.lucky_number    || undefined,
    compatible_sign: c.compatible_sign || undefined,
    generated_at: new Date().toISOString(),
  };
}
