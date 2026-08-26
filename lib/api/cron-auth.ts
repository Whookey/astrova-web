import { cronSecret } from "@/lib/config/env";
import { timingSafeEqual } from "node:crypto";

// Shared secret check for the cron-triggered routes.
//
// Compared in constant time: a plain !== leaks the secret one character at a
// time to anyone who can measure response latency across many requests.
export function isAuthorizedCronRequest(request: Request): boolean {
  if (!cronSecret) return false;

  const provided =
    request.headers.get("x-cron-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";

  const a = Buffer.from(provided);
  const b = Buffer.from(cronSecret);
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}
