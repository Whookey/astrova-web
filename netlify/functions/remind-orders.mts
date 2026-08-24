// Netlify Scheduled Function — abandoned checkout recovery.
//
// Orders are recorded before the buyer leaves for the payment page, so a row
// still 'pending' a couple of hours later is an abandoned checkout. This sweep
// mails those buyers once, with their chart already computed and a link back to
// where they stopped.
//
// Hourly. The route itself decides who is old enough to contact and claims each
// row before sending, so running more often would only add empty passes and
// running less often would let warm intent go cold.
//
// Unlike the report sweep this one is fast — a handful of small emails — so the
// response is waited for rather than abandoned.

const TIMEOUT_MS = 25_000;

export default async function handler() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "").replace(/\/+$/, "");
  const secret = process.env.CRON_SECRET ?? "";

  if (!base || !secret) {
    console.error("abandoned order sweep skipped: missing site url or cron secret", {
      scope: "netlify_cron_reminders",
    });
    return new Response("misconfigured", { status: 500 });
  }

  try {
    const response = await fetch(`${base}/api/natal/remind`, {
      method: "POST",
      headers: { "x-cron-secret": secret, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const body = await response.text();
    if (!response.ok) {
      console.error("abandoned order sweep failed", {
        scope: "netlify_cron_reminders",
        status: response.status,
        body: body.slice(0, 500),
      });
    }
    return new Response(body, { status: response.status });
  } catch (error) {
    console.error("abandoned order sweep errored", {
      scope: "netlify_cron_reminders",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return new Response("error", { status: 500 });
  }
}

export const config = {
  schedule: "17 * * * *",
};
