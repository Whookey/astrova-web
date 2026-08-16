import {
  instagramEnabled,
  redditEnabled,
  socialPublishingEnabled,
  socialWebhookEnabled,
  telegramEnabled,
  videoRenderEnabled,
  xEnabled,
} from "@/lib/config/env";
import { publishToInstagram } from "./platforms/instagram";
import { publishToReddit } from "./platforms/reddit";
import { publishToTelegram } from "./platforms/telegram";
import { publishToWebhook } from "./platforms/webhook";
import { publishToX } from "./platforms/x";
import { claimDuePosts, markFailed, markPublished } from "./queue";
import type { PublishResult, SocialPost } from "./types";
import { renderStoryVideo } from "./video";

const platformEnabled: Record<SocialPost["platform"], () => boolean> = {
  x: () => xEnabled,
  reddit: () => redditEnabled,
  instagram: () => instagramEnabled,
  telegram: () => telegramEnabled,
  webhook: () => socialWebhookEnabled,
};

async function publishOne(post: SocialPost): Promise<PublishResult> {
  if (!platformEnabled[post.platform]()) {
    return {
      ok: false,
      error: `${post.platform}: credentials missing`,
      retryable: false,
    };
  }

  switch (post.platform) {
    case "x":
      return publishToX(post);
    case "reddit":
      return publishToReddit(post);
    case "telegram":
      return publishToTelegram(post);
    case "webhook":
      return publishToWebhook(post);
    case "instagram": {
      // Try to upgrade the image card to a Reel. If rendering isn't configured
      // or fails, fall through and publish the image — a missing video must
      // never cost us the post.
      if (videoRenderEnabled && post.mediaUrl && post.mediaKind === "image") {
        const videoUrl = await renderStoryVideo(post.mediaUrl);
        if (videoUrl) {
          return publishToInstagram({ ...post, mediaUrl: videoUrl, mediaKind: "video" });
        }
      }
      return publishToInstagram(post);
    }
    default:
      return { ok: false, error: "unknown platform", retryable: false };
  }
}

export type PublishRunSummary = {
  claimed: number;
  published: number;
  failed: number;
  results: Array<{
    id: string;
    platform: string;
    ok: boolean;
    error?: string;
    url?: string | null;
  }>;
};

export async function runPublishCycle(limit = 5): Promise<PublishRunSummary> {
  const summary: PublishRunSummary = { claimed: 0, published: 0, failed: 0, results: [] };

  if (!socialPublishingEnabled) {
    return summary;
  }

  const due = await claimDuePosts(limit);
  summary.claimed = due.length;

  // Sequential rather than parallel: these are rate-limited third-party APIs
  // and a burst is exactly what trips their automation heuristics.
  for (const post of due) {
    const result = await publishOne(post);

    if (result.ok) {
      await markPublished(post.id, result.externalId, result.externalUrl);
      summary.published += 1;
      summary.results.push({
        id: post.id,
        platform: post.platform,
        ok: true,
        url: result.externalUrl,
      });
    } else {
      await markFailed(post.id, result.error, result.retryable);
      summary.failed += 1;
      summary.results.push({
        id: post.id,
        platform: post.platform,
        ok: false,
        error: result.error,
      });
      console.error("social publish failed", {
        scope: "lib_social_publisher",
        platform: post.platform,
        postId: post.id,
        error: result.error,
        retryable: result.retryable,
      });
    }
  }

  return summary;
}
