// Netlify Scheduled Function — the once-a-day pipeline.
//
// Runs at 00:00 UTC = 03:00 Europe/Istanbul. All three jobs are independent:
// the social planner builds its copy from the deterministic generators in
// lib/content, not from whatever the AI step wrote, so nothing here has to wait
// on anything else and they fire in parallel.
//
// Timeouts are deliberate. A scheduled function has a short synchronous budget
// while these routes legitimately run for minutes (12 OpenAI completions). The
// route runs as its own function invocation and is not cancelled when the
// caller disconnects, so we stop waiting after 8s and record the job as
// started. A timeout is not a failure here; a non-2xx status is.

const TRIGGER_TIMEOUT_MS = 8000;

// Gunluk burc yorumlari bir modele degil, tarihe ve burca gore tohumlanmis
// deterministik bir uretece dayaniyor (buildDailyHoroscope): her istekte
// uretilip veritabaninda onbellege aliniyor, her gun degisiyor ve hicbir
// saglayiciya bagli degil. Buradaki "gunluk-analiz" isi bunun yerine bir
// Supabase edge function cagiriyordu; o function depoda yok ve tablodaki son
// kayit 19 Mayis 2026 -- yani is uc aydir sessizce basarisiz oluyor, sayfalar
// uretece dusuyor ve kimse bir sey kaybetmiyordu. Model butcesi, birinin para
// odedigi rapora gidiyor; ucretsiz sayfalar zaten calisan yerde kaliyor.
//
// "sosyal-plan" da kaldirildi: yayin mimarisiyle birlikte o uc de silindi.
const JOBS = [
  { job: "indexnow-ping", path: "/api/seo/ping" },
];

async function trigger(job: string, path: string) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "").replace(/\/+$/, "");
  const secret = process.env.CRON_SECRET ?? "";

  if (!base || !secret) {
    return { job, outcome: "atlandı: NEXT_PUBLIC_SITE_URL veya CRON_SECRET tanımlı değil" };
  }

  try {
    const response = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { "x-cron-secret": secret },
      signal: AbortSignal.timeout(TRIGGER_TIMEOUT_MS),
    });
    return {
      job,
      outcome: response.ok ? `tamam: HTTP ${response.status}` : `hata: HTTP ${response.status}`,
    };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      return { job, outcome: "başlatıldı (arka planda sürüyor)" };
    }
    return { job, outcome: `hata: ${error instanceof Error ? error.message : "bilinmiyor"}` };
  }
}

export default async function handler() {
  const results = await Promise.all(JOBS.map((entry) => trigger(entry.job, entry.path)));

  const failed = results.filter((item) => item.outcome.startsWith("hata"));
  if (failed.length > 0) {
    console.error("scheduled daily jobs had failures", { scope: "netlify_cron_daily", results });
  } else {
    console.log("scheduled daily jobs dispatched", { scope: "netlify_cron_daily", results });
  }

  return new Response(JSON.stringify({ results }), {
    headers: { "content-type": "application/json" },
  });
}

export const config = {
  // 03:00 Europe/Istanbul. Netlify cron expressions are always UTC.
  schedule: "0 0 * * *",
};
