// Netlify Scheduled Function — drip-feeds the day's seeded community posts.
//
// Hourly rather than nightly on purpose: each seeded post has a slot whose
// local time must have arrived before it is written, so the timeline fills in
// across the day instead of all at once at 03:00. seed_log makes every insert
// idempotent, so an extra run costs nothing.

const TRIGGER_TIMEOUT_MS = 8000;

export default async function handler() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "").replace(/\/+$/, "");
  const secret = process.env.CRON_SECRET ?? "";

  if (!base || !secret) {
    console.error("scheduled seeding skipped: missing site url or cron secret", {
      scope: "netlify_cron_seed",
    });
    return new Response("misconfigured", { status: 500 });
  }

  try {
    const response = await fetch(`${base}/api/seed/community`, {
      method: "POST",
      headers: { "x-cron-secret": secret },
      signal: AbortSignal.timeout(TRIGGER_TIMEOUT_MS),
    });

    const body = await response.text();
    if (!response.ok) {
      console.error("scheduled seeding failed", {
        scope: "netlify_cron_seed",
        status: response.status,
        body: body.slice(0, 500),
      });
    }
    return new Response(body, { status: response.status });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      return new Response("seeding started", { status: 202 });
    }
    console.error("scheduled seeding errored", {
      scope: "netlify_cron_seed",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return new Response("error", { status: 500 });
  }
}

export const config = {
  // Every hour, on the hour.
  schedule: "0 * * * *",
};
