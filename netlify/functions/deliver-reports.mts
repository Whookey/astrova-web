// Netlify Scheduled Function — safety net for paid report delivery.
//
// The report is normally written the moment an order is marked paid, triggered
// straight from the admin action. This sweep exists for the cases that path
// cannot cover: the trigger request never arrived, the model call failed, or
// the mail bounced off a temporary outage. It re-runs anything still marked
// paid with no report.
//
// Every 5 minutes. fulfilOrder claims each row before generating, so this can
// never duplicate work the immediate trigger is already doing — worth being
// careful about, since each duplicate would be a paid model call.
//
// The interval is the customer's waiting time, not a housekeeping detail. A
// generation that fails -- the model was throttled, or the verifier caught an
// invented placement -- is only retried on the next pass, and until then a
// buyer who has paid is looking at nothing. Halving the interval halves that
// wait; the cost is one more invocation of a function that usually does
// nothing.
//
// Same 8s disconnect as the other schedulers: writing a report takes a minute
// or more and the route keeps running after we stop listening.

const TRIGGER_TIMEOUT_MS = 8000;

export default async function handler() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "").replace(/\/+$/, "");
  const secret = process.env.CRON_SECRET ?? "";

  if (!base || !secret) {
    console.error("scheduled report delivery skipped: missing site url or cron secret", {
      scope: "netlify_cron_reports",
    });
    return new Response("misconfigured", { status: 500 });
  }

  try {
    const response = await fetch(`${base}/api/natal/fulfil`, {
      method: "POST",
      headers: { "x-cron-secret": secret, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(TRIGGER_TIMEOUT_MS),
    });

    const body = await response.text();
    if (!response.ok) {
      console.error("scheduled report delivery failed", {
        scope: "netlify_cron_reports",
        status: response.status,
        body: body.slice(0, 500),
      });
    }
    return new Response(body, { status: response.status });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      // Expected whenever there is a report to write.
      return new Response("report sweep started", { status: 202 });
    }
    console.error("scheduled report delivery errored", {
      scope: "netlify_cron_reports",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return new Response("error", { status: 500 });
  }
}

export const config = {
  schedule: "*/5 * * * *",
};
