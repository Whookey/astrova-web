// Netlify Scheduled Function — push bildirimlerini gonderir.
//
// Bes dakikada bir. Daha seyrek olsaydi "biri gonderine yorum yaptı"
// bildirimi konusma bittikten sonra gelirdi; daha sik olsaydi cogu tur bos
// donerdi ve sessiz saatteki bir kullanici icin ayni satir gunde yuzlerce kez
// okunurdu.
//
// Is /api/notifications/push ucunu tetikliyor ve sonucu bekliyor: gunluk
// isten farkli olarak bu uc kisa (tek bir toplu Expo cagrisi) ve sonucun
// loglanmasi, sessizce bozulan bir bildirim hattini fark etmenin tek yolu.

const TIMEOUT_MS = 20_000;

export default async function handler() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "").replace(/\/+$/, "");
  const secret = process.env.CRON_SECRET ?? "";

  if (!base || !secret) {
    console.warn("push job atlandı: NEXT_PUBLIC_SITE_URL veya CRON_SECRET tanımlı değil", {
      scope: "netlify_cron_push",
    });
    return new Response(JSON.stringify({ outcome: "atlandı" }), {
      headers: { "content-type": "application/json" },
    });
  }

  try {
    const response = await fetch(`${base}/api/notifications/push`, {
      method: "POST",
      headers: { "x-cron-secret": secret },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const payload = await response.text();

    if (!response.ok) {
      console.error("push job başarısız", {
        scope: "netlify_cron_push",
        status: response.status,
        payload: payload.slice(0, 500),
      });
    } else {
      console.log("push job tamam", {
        scope: "netlify_cron_push",
        payload: payload.slice(0, 500),
      });
    }

    return new Response(payload, { headers: { "content-type": "application/json" } });
  } catch (error) {
    const name = error instanceof Error ? error.name : "bilinmeyen";
    // Zaman asimi burada bir hata: uc kisa surmeli. Uzun suruyorsa toplu is
    // buyumus demektir ve bunu gormek gerekiyor.
    console.error("push job hata", { scope: "netlify_cron_push", name });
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
