import type { ZodiacSign } from "@/lib/domain/astrova";

export const socialPlatforms = ["x", "reddit", "instagram", "telegram", "webhook"] as const;
export type SocialPlatform = (typeof socialPlatforms)[number];

export const socialKinds = [
  "daily_horoscope",
  "compatibility",
  "tip",
  "weekly_roundup",
] as const;
export type SocialKind = (typeof socialKinds)[number];

export type SocialStatus =
  | "draft"
  | "approved"
  | "publishing"
  | "published"
  | "failed"
  | "skipped";

export type MediaKind = "none" | "image" | "video";

export type SocialPost = {
  id: string;
  platform: SocialPlatform;
  kind: SocialKind;
  zodiacSign: ZodiacSign | null;
  dateKey: string;
  dedupeKey: string;
  body: string;
  title: string | null;
  linkUrl: string | null;
  mediaUrl: string | null;
  mediaKind: MediaKind;
  scheduledAt: string;
  status: SocialStatus;
  attempts: number;
  lastError: string | null;
  externalId: string | null;
  externalUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
};

// What the planner produces before anything is written to the queue.
export type PlannedPost = {
  platform: SocialPlatform;
  kind: SocialKind;
  zodiacSign: ZodiacSign | null;
  dateKey: string;
  dedupeKey: string;
  body: string;
  title?: string | null;
  linkUrl?: string | null;
  mediaUrl?: string | null;
  mediaKind?: MediaKind;
  scheduledAt: string;
};

export type PublishResult =
  | { ok: true; externalId: string | null; externalUrl: string | null }
  | { ok: false; error: string; retryable: boolean };
