// Netlify Scheduled Function — drains the social publishing queue.
//
// Runs every 15 minutes. Claiming is atomic in Postgres (claim_due_social_posts
// uses FOR UPDATE SKIP LOCKED), so an overlapping run can never publish the
// same post twice and this schedule is safe to keep tight.
//
// As with the daily job, we stop waiting after 8s: Instagram's container →
// poll → publish handshake can take far longer than a scheduled function may
// block for, and the route keeps running after we disconnect.

const TRIGGER_TIMEOUT_MS = 8000;

export default async function handler() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "").replace(/\/+$/, "");
  const secret = process.env.CRON_SECRET ?? "";

  if (!base || !secret) {
    console.error("scheduled publish skipped: missing site url or cron secret", {
      scope: "netlify_cron_publish",
    });
    return new Response("misconfigured", { status: 500 });
  }

  try {
    const response = await fetch(`${base}/api/social/publish`, {
      method: "POST",
      headers: { "x-cron-secret": secret },
      signal: AbortSignal.timeout(TRIGGER_TIMEOUT_MS),
    });

    const body = await response.text();
    if (!response.ok) {
      console.error("scheduled publish failed", {
        scope: "netlify_cron_publish",
        status: response.status,
        body: body.slice(0, 500),
      });
    }
    return new Response(body, { status: response.status });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      // Expected whenever there is real work to do.
      return new Response("publish cycle started", { status: 202 });
    }
    console.error("scheduled publish errored", {
      scope: "netlify_cron_publish",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return new Response("error", { status: 500 });
  }
}

export const config = {
  schedule: "*/15 * * * *",
};
