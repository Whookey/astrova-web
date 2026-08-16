import { instagramAccessToken, instagramUserId } from "@/lib/config/env";
import type { PublishResult, SocialPost } from "../types";

// Instagram Graph API content publishing.
//
// Two-step protocol: create a media container, then publish it. Video (Reels)
// containers are processed asynchronously, so the container has to be polled
// until status_code is FINISHED before publishing — publishing early fails.
//
// Requirements on the account side: an Instagram *Business* (or Creator)
// account linked to a Facebook Page, and a long-lived Page access token with
// instagram_content_publish permission.

const graphVersion = "v21.0";

type ContainerStatus = "IN_PROGRESS" | "FINISHED" | "ERROR" | "EXPIRED" | "PUBLISHED";

async function createContainer(post: SocialPost): Promise<
  { ok: true; id: string } | { ok: false; error: string; retryable: boolean }
> {
  const params = new URLSearchParams({
    caption: post.body,
    access_token: instagramAccessToken,
  });

  if (post.mediaKind === "video" && post.mediaUrl) {
    params.set("media_type", "REELS");
    params.set("video_url", post.mediaUrl);
    params.set("share_to_feed", "true");
  } else if (post.mediaUrl) {
    params.set("image_url", post.mediaUrl);
  } else {
    return { ok: false, error: "instagram: media url missing", retryable: false };
  }

  const response = await fetch(
    `https://graph.facebook.com/${graphVersion}/${instagramUserId}/media`,
    { method: "POST", body: params, signal: AbortSignal.timeout(30_000) },
  );

  const payload = (await response.json().catch(() => null)) as {
    id?: string;
    error?: { message?: string; code?: number };
  } | null;

  if (!response.ok || !payload?.id) {
    return {
      ok: false,
      error: `instagram: ${payload?.error?.message ?? `http_${response.status}`}`,
      retryable: response.status === 429 || response.status >= 500,
    };
  }

  return { ok: true, id: payload.id };
}

async function waitForContainer(containerId: string): Promise<
  { ok: true } | { ok: false; error: string; retryable: boolean }
> {
  // Reels encoding usually finishes within ~30s; give it up to ~2 minutes.
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const response = await fetch(
      `https://graph.facebook.com/${graphVersion}/${containerId}?fields=status_code,status&access_token=${encodeURIComponent(instagramAccessToken)}`,
      { signal: AbortSignal.timeout(15_000) },
    );

    const payload = (await response.json().catch(() => null)) as {
      status_code?: ContainerStatus;
      status?: string;
    } | null;

    const status = payload?.status_code;
    if (status === "FINISHED") return { ok: true };
    if (status === "ERROR" || status === "EXPIRED") {
      return {
        ok: false,
        error: `instagram: container ${status} ${payload?.status ?? ""}`.trim(),
        retryable: false,
      };
    }

    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  return { ok: false, error: "instagram: container processing timeout", retryable: true };
}

export async function publishToInstagram(post: SocialPost): Promise<PublishResult> {
  try {
    const container = await createContainer(post);
    if (!container.ok) return container;

    // Images are ready immediately; only video needs the polling loop.
    if (post.mediaKind === "video") {
      const ready = await waitForContainer(container.id);
      if (!ready.ok) return ready;
    }

    const response = await fetch(
      `https://graph.facebook.com/${graphVersion}/${instagramUserId}/media_publish`,
      {
        method: "POST",
        body: new URLSearchParams({
          creation_id: container.id,
          access_token: instagramAccessToken,
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );

    const payload = (await response.json().catch(() => null)) as {
      id?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok || !payload?.id) {
      return {
        ok: false,
        error: `instagram: ${payload?.error?.message ?? `http_${response.status}`}`,
        retryable: response.status === 429 || response.status >= 500,
      };
    }

    return {
      ok: true,
      externalId: payload.id,
      externalUrl: `https://www.instagram.com/p/${payload.id}`,
    };
  } catch (error) {
    return {
      ok: false,
      error: `instagram: ${error instanceof Error ? error.message : "unknown_error"}`,
      retryable: true,
    };
  }
}
