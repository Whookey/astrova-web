import { createHmac } from "node:crypto";
import { socialWebhookSecret, socialWebhookUrl } from "@/lib/config/env";
import type { PublishResult, SocialPost } from "../types";

// Generic outbound webhook. Anything we don't talk to directly — TikTok,
// Pinterest, Facebook Pages, LinkedIn, a Buffer/Make/Zapier scenario — can be
// driven from here without new code: point SOCIAL_WEBHOOK_URL at the scenario
// and it receives the fully-rendered post.
//
// The payload is signed with HMAC-SHA256 so the receiver can verify it really
// came from us before publishing anything.

export async function publishToWebhook(post: SocialPost): Promise<PublishResult> {
  const payload = JSON.stringify({
    id: post.id,
    kind: post.kind,
    zodiacSign: post.zodiacSign,
    dateKey: post.dateKey,
    title: post.title,
    body: post.body,
    linkUrl: post.linkUrl,
    mediaUrl: post.mediaUrl,
    mediaKind: post.mediaKind,
    scheduledAt: post.scheduledAt,
  });

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (socialWebhookSecret) {
    headers["X-Astrova-Signature"] = createHmac("sha256", socialWebhookSecret)
      .update(payload)
      .digest("hex");
  }

  try {
    const response = await fetch(socialWebhookUrl, {
      method: "POST",
      headers,
      body: payload,
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `webhook: http_${response.status}`,
        retryable: response.status === 429 || response.status >= 500,
      };
    }

    return { ok: true, externalId: null, externalUrl: null };
  } catch (error) {
    return {
      ok: false,
      error: `webhook: ${error instanceof Error ? error.message : "unknown_error"}`,
      retryable: true,
    };
  }
}
