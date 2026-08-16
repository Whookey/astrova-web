import {
  redditClientId,
  redditClientSecret,
  redditPassword,
  redditSubreddits,
  redditUsername,
} from "@/lib/config/env";
import type { PublishResult, SocialPost } from "../types";

// Reddit submission via a "script" app posting as its own account.
//
// Important operational note, not just a code comment: Reddit treats
// promotional self-posting into communities you don't moderate as spam, and
// both the account and the domain can be banned for it. REDDIT_SUBREDDITS
// should point at your own subreddit, or at communities whose rules explicitly
// allow daily horoscope posts. This adapter deliberately posts a self (text)
// post with the link as a source line inside the body rather than a bare link
// submission, because that is what most communities tolerate.

const userAgent = "web:astrova-web:v1.0 (by /u/astrova)";

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string | null> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  const credentials = Buffer.from(`${redditClientId}:${redditClientSecret}`).toString("base64");

  const response = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": userAgent,
    },
    body: new URLSearchParams({
      grant_type: "password",
      username: redditUsername,
      password: redditPassword,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) return null;

  const payload = (await response.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
  } | null;

  if (!payload?.access_token) return null;

  cachedToken = {
    token: payload.access_token,
    expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

// Rotates across configured subreddits by day so one community doesn't receive
// every single post.
export function subredditForDate(dateKey: string): string | null {
  if (redditSubreddits.length === 0) return null;
  const dayNumber = Math.floor(new Date(`${dateKey}T00:00:00Z`).getTime() / 86_400_000);
  return redditSubreddits[Math.abs(dayNumber) % redditSubreddits.length];
}

export async function publishToReddit(post: SocialPost): Promise<PublishResult> {
  const subreddit = subredditForDate(post.dateKey);
  if (!subreddit) {
    return { ok: false, error: "reddit: no subreddit configured", retryable: false };
  }

  try {
    const token = await getAccessToken();
    if (!token) {
      return { ok: false, error: "reddit: auth failed", retryable: true };
    }

    const response = await fetch("https://oauth.reddit.com/api/submit", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": userAgent,
      },
      body: new URLSearchParams({
        sr: subreddit,
        kind: "self",
        title: post.title ?? "Günlük burç yorumu",
        text: post.body,
        api_type: "json",
resubmit: "true",
      }),
      signal: AbortSignal.timeout(25_000),
    });

    const payload = (await response.json().catch(() => null)) as {
      json?: {
        errors?: string[][];
        data?: { id?: string; url?: string; name?: string };
      };
    } | null;

    if (!response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      return { ok: false, error: `reddit: http_${response.status}`, retryable };
    }

    const errors = payload?.json?.errors ?? [];
    if (errors.length > 0) {
      const [code, message] = errors[0];
      // RATELIMIT means "you're posting too fast" — worth retrying later.
      const retryable = String(code).toUpperCase().includes("RATELIMIT");
      return {
        ok: false,
        error: `reddit: ${code} ${message ?? ""}`.trim(),
        retryable,
      };
    }

    const data = payload?.json?.data;
    return {
      ok: true,
      externalId: data?.name ?? data?.id ?? null,
      externalUrl: data?.url ?? null,
    };
  } catch (error) {
    return {
      ok: false,
      error: `reddit: ${error instanceof Error ? error.message : "unknown_error"}`,
      retryable: true,
    };
  }
}
