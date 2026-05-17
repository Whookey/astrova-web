import type { SupabaseClient } from "@supabase/supabase-js";

// Two-tier rate limiting:
//   1. Authenticated callers: use the assert_rate_limit Postgres RPC. This
//      consumes a row in the rate_limits table keyed on (user_id, action) and
//      enforces the window/quota atomically — survives multi-instance, no
//      shared cache required.
//   2. Anonymous callers: same RPC accepts NULL user (gated by IP key) when
//      available; otherwise fall back to an in-memory token bucket per
//      Lambda/Edge instance. Not ideal at scale, but blocks the obvious
//      abuse pattern (the same client hammering one instance) without
//      requiring a Redis dep.
//
// All call sites should pass a unique `action` string. Quotas live here so
// security review can audit the whole limit map in one place.

type RateLimitResult = {
  ok: boolean;
  // Seconds until the caller can retry. Best-effort estimate.
  retryAfterSeconds: number;
};

type AnonBucket = {
  count: number;
  resetAt: number;
};

const anonBuckets = new Map<string, AnonBucket>();
const ANON_BUCKET_HARD_CAP = 5000; // Drop oldest entries past this to bound memory

function getClientKey(request: Request): string {
  // Netlify/Vercel forward client IP via x-forwarded-for; fall back to
  // x-real-ip and finally a constant so we still rate-limit when proxies
  // strip headers (which means all anonymous callers share a bucket — that
  // is intentional, it caps aggregate abuse).
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "shared-anon";
}

function checkAnonBucket(key: string, max: number, windowSeconds: number): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = anonBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    if (anonBuckets.size >= ANON_BUCKET_HARD_CAP) {
      // Evict the oldest expiring bucket; cheap O(n) but n is bounded.
      let oldestKey: string | null = null;
      let oldestAt = Infinity;
      for (const [k, v] of anonBuckets) {
        if (v.resetAt < oldestAt) {
          oldestAt = v.resetAt;
          oldestKey = k;
        }
      }
      if (oldestKey) anonBuckets.delete(oldestKey);
    }
    anonBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= max) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { ok: true, retryAfterSeconds: 0 };
}

type EnforceArgs = {
  request: Request;
  // Action key. Keep stable — used as the partition for both Postgres and
  // in-memory buckets.
  action: string;
  max: number;
  windowSeconds: number;
  // Authenticated callers: pass a server-bound supabase + user id. We will
  // use the assert_rate_limit RPC for atomic counting.
  supabase?: SupabaseClient | null;
  userId?: string | null;
};

export async function enforceRateLimit(args: EnforceArgs): Promise<RateLimitResult> {
  // Authenticated: try the DB-side limiter. Mirrors the inline graceful-
  // degradation pattern used in app/api/posts/route.ts so a missing RPC does
  // not crash the route — it just falls through to the in-memory check.
  if (args.supabase && args.userId) {
    try {
      const { error } = await args.supabase.rpc("assert_rate_limit", {
        p_action: args.action,
        p_max: args.max,
        p_window_seconds: args.windowSeconds,
      });

      if (!error) {
        return { ok: true, retryAfterSeconds: 0 };
      }

      const msg = (error.message ?? "").toLowerCase();
      const code = String((error as { code?: string }).code ?? "");
      const isMissingFunction =
        code === "42883" ||
        code === "PGRST202" ||
        msg.includes("assert_rate_limit") ||
        msg.includes("not found");

      if (msg.includes("rate_limited") || msg.includes("rate limit")) {
        return { ok: false, retryAfterSeconds: args.windowSeconds };
      }

      if (!isMissingFunction) {
        // Some other DB error — be conservative and allow, but log so an
        // operator can notice. Failing closed (denying) on every DB blip
        // would create more outages than abuse incidents.
        console.warn("rate limit RPC failed", {
          scope: "lib_security_rate_limit",
          action: args.action,
          error: msg,
        });
        return { ok: true, retryAfterSeconds: 0 };
      }
      // fall through to in-memory
    } catch (err) {
      console.warn("rate limit RPC threw", {
        scope: "lib_security_rate_limit",
        action: args.action,
        error: err instanceof Error ? err.message : "unknown_error",
      });
    }
  }

  const key = `${args.action}:${args.userId ?? getClientKey(args.request)}`;
  return checkAnonBucket(key, args.max, args.windowSeconds);
}

export function rateLimitedResponse(retryAfterSeconds: number) {
  return new Response(
    JSON.stringify({
      success: false,
      data: null,
      error: { code: "RATE_LIMITED", message: "Çok hızlı denedin. Birazdan tekrar dene." },
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.max(1, Math.floor(retryAfterSeconds))),
      },
    },
  );
}
