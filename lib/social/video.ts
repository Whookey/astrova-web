import { shotstackApiKey, shotstackEnv, videoRenderEnabled } from "@/lib/config/env";

// Optional Reels video rendering.
//
// Instagram's REELS media type needs an MP4 at a public URL. Rendering video
// inside a serverless function is not viable (ffmpeg binary, memory, and the
// execution time limit), so this delegates to Shotstack: we POST an edit
// description, poll until the render finishes, and hand the resulting MP4 URL
// to the Instagram adapter.
//
// If SHOTSTACK_API_KEY is unset, renderStoryVideo returns null and the caller
// publishes an image post instead — the pipeline never blocks on video.

function apiBase() {
  return `https://api.shotstack.io/edit/${shotstackEnv}`;
}

type RenderStatus = "queued" | "fetching" | "rendering" | "saving" | "done" | "failed";

async function startRender(imageUrl: string, durationSeconds: number): Promise<string | null> {
  // A single full-bleed image with a slow zoom, which is what a static-card
  // Reel is: motion is what makes the platform treat it as video content.
  const timeline = {
    background: "#070714",
    tracks: [
      {
        clips: [
          {
            asset: { type: "image", src: imageUrl },
            start: 0,
            length: durationSeconds,
            fit: "cover",
            effect: "zoomInSlow",
            transition: { in: "fade", out: "fade" },
          },
        ],
      },
    ],
  };

  const response = await fetch(`${apiBase()}/render`, {
    method: "POST",
    headers: {
      "x-api-key": shotstackApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeline,
      output: {
        format: "mp4",
        // 1080×1920 vertical.
        size: { width: 1080, height: 1920 },
        fps: 25,
      },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    console.error("shotstack render start failed", {
      scope: "lib_social_video",
      status: response.status,
    });
    return null;
  }

  const payload = (await response.json().catch(() => null)) as {
    response?: { id?: string };
  } | null;

  return payload?.response?.id ?? null;
}

async function pollRender(renderId: string): Promise<string | null> {
  // Renders of a single 8s clip typically finish in well under a minute.
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5000));

    const response = await fetch(`${apiBase()}/render/${renderId}`, {
      headers: { "x-api-key": shotstackApiKey },
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) continue;

    const payload = (await response.json().catch(() => null)) as {
      response?: { status?: RenderStatus; url?: string };
    } | null;

    const status = payload?.response?.status;
    if (status === "done" && payload?.response?.url) return payload.response.url;
    if (status === "failed") return null;
  }

  return null;
}

export async function renderStoryVideo(
  imageUrl: string,
  durationSeconds = 8,
): Promise<string | null> {
  if (!videoRenderEnabled) return null;

  try {
    const renderId = await startRender(imageUrl, durationSeconds);
    if (!renderId) return null;
    return await pollRender(renderId);
  } catch (error) {
    console.error("shotstack render threw", {
      scope: "lib_social_video",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return null;
  }
}
