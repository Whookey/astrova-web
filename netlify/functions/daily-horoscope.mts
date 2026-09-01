// Netlify Scheduled Function — günlük burç bildirimini oluşturur.
//
// Beş dakikada bir, `push-notifications.mts` ile aynı sıklıkta. Günde bir kez
// çalıştırılamıyor: her kullanıcının bildirim saati kendi saat diliminde
// (`notification_preferences.daily_hour`) ve iş ancak sık dönerse herkesin
// sabahını yakalayabiliyor. Saat karşılaştırması saatin tamamını kapsıyor, bu
// yüzden bir tur kaçsa bile aynı saat içindeki bir sonraki tur yakalıyor.
//
// Aynı kişiye günde iki bildirim gitmesini engelleyen şey burası değil,
// veritabanı: `notifications.dedupe_key` benzersiz ve çakışan yazma sessizce
// düşüyor (20260901_gunluk_burc_bildirimi.sql).
//
// Bu iş yalnızca satırı **yazıyor**. Gönderme işi push işine ait; ikisini
// ayırmak sessiz saat ve ölü jeton mantığının tek yerde kalmasını sağlıyor.
// Satır en geç beş dakika içinde teslim ediliyor.

const TIMEOUT_MS = 20_000;

export default async function handler() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "").replace(/\/+$/, "");
  const secret = process.env.CRON_SECRET ?? "";

  if (!base || !secret) {
    console.warn("günlük burç işi atlandı: NEXT_PUBLIC_SITE_URL veya CRON_SECRET tanımlı değil", {
      scope: "netlify_cron_daily_horoscope",
    });
    return new Response(JSON.stringify({ outcome: "atlandı" }), {
      headers: { "content-type": "application/json" },
    });
  }

  try {
    const response = await fetch(`${base}/api/notifications/daily`, {
      method: "POST",
      headers: { "x-cron-secret": secret },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const payload = await response.text();

    if (!response.ok) {
      console.error("günlük burç işi başarısız", {
        scope: "netlify_cron_daily_horoscope",
        status: response.status,
        payload: payload.slice(0, 500),
      });
    } else {
      console.log("günlük burç işi tamam", {
        scope: "netlify_cron_daily_horoscope",
        payload: payload.slice(0, 500),
      });
    }

    return new Response(payload, { headers: { "content-type": "application/json" } });
  } catch (error) {
    const name = error instanceof Error ? error.name : "bilinmeyen";
    console.error("günlük burç işi hata", { scope: "netlify_cron_daily_horoscope", name });
    return new Response(JSON.stringify({ outcome: "hata", name }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
}

export const config = {
  // Her 5 dakikada bir. Netlify cron ifadeleri her zaman UTC.
  schedule: "*/5 * * * *",
};
