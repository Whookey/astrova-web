import { createAdminSupabaseClient } from "@/lib/admin/client";
import type { ZodiacSign } from "@/lib/domain/astrova";
import type {
  MediaKind,
  PlannedPost,
  SocialKind,
  SocialPlatform,
  SocialPost,
  SocialStatus,
} from "./types";

// Persistence for the social queue. Every function here uses the service-role
// client: these tables have RLS enabled with no policies, so they are
// unreachable from the browser by construction.

type Row = Record<string, unknown>;

function mapRow(row: Row): SocialPost {
  return {
    id: String(row.id ?? ""),
    platform: String(row.platform ?? "webhook") as SocialPlatform,
    kind: String(row.kind ?? "daily_horoscope") as SocialKind,
    zodiacSign: (row.zodiac_sign as ZodiacSign | null) ?? null,
    dateKey: String(row.date_key ?? ""),
    dedupeKey: String(row.dedupe_key ?? ""),
    body: String(row.body ?? ""),
    title: (row.title as string | null) ?? null,
    linkUrl: (row.link_url as string | null) ?? null,
    mediaUrl: (row.media_url as string | null) ?? null,
    mediaKind: String(row.media_kind ?? "none") as MediaKind,
    scheduledAt: String(row.scheduled_at ?? ""),
    status: String(row.status ?? "draft") as SocialStatus,
    attempts: Number(row.attempts ?? 0),
    lastError: (row.last_error as string | null) ?? null,
    externalId: (row.external_id as string | null) ?? null,
    externalUrl: (row.external_url as string | null) ?? null,
    publishedAt: (row.published_at as string | null) ?? null,
    createdAt: String(row.created_at ?? ""),
  };
}

export class SocialQueueUnavailableError extends Error {
  constructor() {
    super("social_queue_unavailable");
  }
}

// Inserts planned posts, ignoring any whose dedupe_key already exists. This is
// what makes the planner safe to run repeatedly on the same day.
export async function enqueuePosts(
  posts: PlannedPost[],
  status: SocialStatus,
): Promise<{ inserted: number; skipped: number }> {
  if (posts.length === 0) return { inserted: 0, skipped: 0 };

  const admin = createAdminSupabaseClient();
  if (!admin) throw new SocialQueueUnavailableError();

  const rows = posts.map((post) => ({
    platform: post.platform,
    kind: post.kind,
    zodiac_sign: post.zodiacSign,
    date_key: post.dateKey,
    dedupe_key: post.dedupeKey,
    body: post.body,
    title: post.title ?? null,
    link_url: post.linkUrl ?? null,
    media_url: post.mediaUrl ?? null,
    media_kind: post.mediaKind ?? "none",
    scheduled_at: post.scheduledAt,
    status,
  }));

  const { data, error } = await admin
    .from("social_posts")
    .upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true })
    .select("id");

  if (error) throw new Error(error.message);

  const inserted = (data ?? []).length;
  return { inserted, skipped: posts.length - inserted };
}

// Atomically claims due posts via the SQL function, so overlapping cron runs
// cannot double-publish.
export async function claimDuePosts(limit: number): Promise<SocialPost[]> {
  const admin = createAdminSupabaseClient();
  if (!admin) throw new SocialQueueUnavailableError();

  const { data, error } = await admin.rpc("claim_due_social_posts", { p_limit: limit });
  if (error) throw new Error(error.message);

  return ((data ?? []) as Row[]).map(mapRow);
}

export async function markPublished(
  id: string,
  externalId: string | null,
  externalUrl: string | null,
) {
  const admin = createAdminSupabaseClient();
  if (!admin) return;

  await admin
    .from("social_posts")
    .update({
      status: "published",
      external_id: externalId,
      external_url: externalUrl,
      published_at: new Date().toISOString(),
      last_error: null,
    })
    .eq("id", id);
}

// A retryable failure goes back to 'approved' so the next cron run picks it up;
// the attempts counter (already incremented at claim time) caps this at 3.
export async function markFailed(id: string, error: string, retryable: boolean) {
  const admin = createAdminSupabaseClient();
  if (!admin) return;

  await admin
    .from("social_posts")
    .update({
      status: retryable ? "approved" : "failed",
      last_error: error.slice(0, 500),
    })
    .eq("id", id);
}

export async function listRecentPosts(limit = 60): Promise<SocialPost[]> {
  const admin = createAdminSupabaseClient();
  if (!admin) return [];

  const { data } = await admin
    .from("social_posts")
    .select("*")
    .order("scheduled_at", { ascending: false })
    .limit(limit);

  return ((data ?? []) as Row[]).map(mapRow);
}

export async function setPostStatus(id: string, status: SocialStatus) {
  const admin = createAdminSupabaseClient();
  if (!admin) throw new SocialQueueUnavailableError();

  const patch: Record<string, unknown> = { status };
  // Approving a previously failed post gives it a fresh set of attempts.
  if (status === "approved") {
    patch.attempts = 0;
    patch.last_error = null;
  }

  const { error } = await admin.from("social_posts").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function updatePostBody(id: string, body: string) {
  const admin = createAdminSupabaseClient();
  if (!admin) throw new SocialQueueUnavailableError();

  const { error } = await admin.from("social_posts").update({ body }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getQueueStats() {
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const statuses: SocialStatus[] = ["draft", "approved", "published", "failed"];
  const counts = await Promise.all(
    statuses.map(async (status) => {
      const { count } = await admin
        .from("social_posts")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      return [status, count ?? 0] as const;
    }),
  );

  return Object.fromEntries(counts) as Record<SocialStatus, number>;
}
