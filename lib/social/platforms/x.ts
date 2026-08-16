import { createHmac, randomBytes } from "node:crypto";
import {
  xAccessSecret,
  xAccessToken,
  xApiKey,
  xApiSecret,
} from "@/lib/config/env";
import type { PublishResult, SocialPost } from "../types";

// X (Twitter) API v2 tweet creation, signed with OAuth 1.0a user context.
//
// OAuth 1.0a is used rather than OAuth 2.0 because a single bot account posting
// as itself gets permanent credentials from the developer portal, with no
// refresh-token dance to run inside a cron job.

function percentEncode(value: string) {
  return encodeURIComponent(value).replace(
    /[!*'()]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function buildOAuthHeader(method: string, url: string) {
  const params: Record<string, string> = {
    oauth_consumer_key: xApiKey,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: xAccessToken,
    oauth_version: "1.0",
  };

  // v2 endpoints send the payload as JSON, which is not part of the signature
  // base string — only the OAuth params and any query params are.
  const paramString = Object.keys(params)
    .sort()
    .map((key) => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join("&");

  const baseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(paramString),
  ].join("&");

  const signingKey = `${percentEncode(xApiSecret)}&${percentEncode(xAccessSecret)}`;
  const signature = createHmac("sha1", signingKey).update(baseString).digest("base64");

  const headerParams: Record<string, string> = { ...params, oauth_signature: signature };

  return `OAuth ${Object.keys(headerParams)
    .sort()
    .map((key) => `${percentEncode(key)}="${percentEncode(headerParams[key])}"`)
    .join(", ")}`;
}

export async function publishToX(post: SocialPost): Promise<PublishResult> {
  const url = "https://api.twitter.com/2/tweets";
  const text = post.linkUrl ? `${post.body}\n${post.linkUrl}` : post.body;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: buildOAuthHeader("POST", url),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20_000),
    });

    const payload = (await response.json().catch(() => null)) as {
      data?: { id?: string };
      detail?: string;
      title?: string;
      errors?: Array<{ message?: string }>;
    } | null;

    if (!response.ok) {
      const message =
        payload?.detail ??
        payload?.errors?.[0]?.message ??
        payload?.title ??
        `http_${response.status}`;

      // 429 = rate limited, 5xx = their side. Both are worth retrying;
      // 4xx like a duplicate tweet or bad credentials are not.
      const retryable = response.status === 429 || response.status >= 500;
      return { ok: false, error: `x: ${message}`, retryable };
    }

    const id = payload?.data?.id ?? null;
    return {
      ok: true,
      externalId: id,
      externalUrl: id ? `https://x.com/i/web/status/${id}` : null,
    };
  } catch (error) {
    return {
      ok: false,
      error: `x: ${error instanceof Error ? error.message : "unknown_error"}`,
      retryable: true,
    };
  }
}
