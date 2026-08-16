import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { getDateKey } from "@/lib/time/date-key";
import { planSeedPosts, type SeedComment, type SeedPost } from "./content";
import { seedEmailFor, seedPersonas, type SeedPersona } from "./personas";

// Writes the day's seeded posts into the real feed.
//
// Runs hourly rather than once a night: each post carries a slot whose local
// time has to have arrived before it is inserted. Dropping five posts at 03:00
// would stamp them all with the same timestamp and make the feed obviously
// machine-filled; spreading them means the timeline reads like a day's
// activity. seed_log makes every insert idempotent, so overlapping or repeated
// runs cannot duplicate anything.

export class SeedingUnavailableError extends Error {
  constructor() {
    super("seeding_unavailable");
  }
}

// Istanbul is UTC+3 year-round since 2016.
const ISTANBUL_OFFSET_HOURS = 3;
// Local hours for slots 0..5.
const SLOT_HOURS = [8, 11, 14, 17, 20, 22];

function slotTimestamp(dateKey: string, slot: number): Date {
  const hour = SLOT_HOURS[Math.min(slot, SLOT_HOURS.length - 1)];
  const midnightUtc = new Date(`${dateKey}T00:00:00Z`).getTime();
  // SLOT_HOURS are Istanbul local hours; shift them back to UTC.
  return new Date(midnightUtc + (hour - ISTANBUL_OFFSET_HOURS) * 3_600_000);
}

async function ensureAccount(
  admin: SupabaseClient,
  persona: SeedPersona,
): Promise<string | null> {
  // Already provisioned?
  const { data: existing } = await admin
    .from("profiles")
    .select("id,is_official")
    .eq("username", persona.username)
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    // Keep the official flag in sync in case the persona list changed.
    if (existing.is_official !== persona.isOfficial) {
      await admin
        .from("profiles")
        .update({ is_official: persona.isOfficial })
        .eq("id", String(existing.id));
    }
    return String(existing.id);
  }

  // A random password nobody ever needs: these accounts are only ever written
  // to through the service role, never signed into.
  const { data: created, error } = await admin.auth.admin.createUser({
    email: seedEmailFor(persona.username),
    password: randomBytes(24).toString("base64url"),
    email_confirm: true,
    user_metadata: {
      username: persona.username,
      display_name: persona.displayName,
      birth_date: persona.birthDate,
      zodiac_sign: persona.zodiacSign,
      bio: persona.bio,
    },
  });

  if (error || !created?.user?.id) {
    console.error("seed account creation failed", {
      scope: "lib_seeding_runner",
      username: persona.username,
      error: error?.message ?? "no_user",
    });
    return null;
  }

  const userId = created.user.id;

  // The signup trigger populates most of the profile from user_metadata; make
  // sure the fields we care about are right regardless of what it did.
  await admin
    .from("profiles")
    .update({
      username: persona.username,
      display_name: persona.displayName,
      zodiac_sign: persona.zodiacSign,
      birth_date: persona.birthDate,
      bio: persona.bio,
      is_official: persona.isOfficial,
    })
    .eq("id", userId);

  return userId;
}

// dedupe_key -> post id (null for comment rows). Used both to skip work already
// done and to find the parent post a seeded reply belongs to.
async function alreadySeeded(
  admin: SupabaseClient,
  keys: string[],
): Promise<Map<string, string | null>> {
  if (keys.length === 0) return new Map();
  const { data } = await admin
    .from("seed_log")
    .select("dedupe_key,post_id")
    .in("dedupe_key", keys);
  return new Map(
    (data ?? []).map((row) => [String(row.dedupe_key), (row.post_id as string | null) ?? null]),
  );
}

export type SeedingSummary = {
  dateKey: string;
  due: number;
  inserted: number;
  skipped: number;
  comments: number;
};

export async function runCommunitySeeding(now = new Date()): Promise<SeedingSummary> {
  const admin = createAdminSupabaseClient();
  if (!admin) throw new SeedingUnavailableError();

  const dateKey = getDateKey();
  const { posts, comments } = planSeedPosts(dateKey);

  // Only the slots whose local time has arrived.
  const due: SeedPost[] = posts.filter(
    (post) => slotTimestamp(dateKey, post.slot).getTime() <= now.getTime(),
  );

  const seen = await alreadySeeded(admin, [
    ...due.map((p) => p.dedupeKey),
    ...comments.map((c) => c.dedupeKey),
    ...posts.map((p) => p.dedupeKey),
  ]);

  const accountIds = new Map<string, string>();
  for (const persona of seedPersonas) {
    const id = await ensureAccount(admin, persona);
    if (id) accountIds.set(persona.username, id);
  }

  let inserted = 0;
  let skipped = 0;

  for (const post of due) {
    if (seen.has(post.dedupeKey)) {
      skipped += 1;
      continue;
    }
    const userId = accountIds.get(post.username);
    if (!userId) {
      skipped += 1;
      continue;
    }

    const createdAt = slotTimestamp(dateKey, post.slot).toISOString();
    const { data: row, error } = await admin
      .from("posts")
      .insert({
        user_id: userId,
        body: post.body,
        kind: "text",
        image_urls: [],
        room_zodiac_sign: post.roomSign,
        created_at: createdAt,
      })
      .select("id")
      .single();

    if (error || !row?.id) {
      console.error("seed post insert failed", {
        scope: "lib_seeding_runner",
        dedupeKey: post.dedupeKey,
        error: error?.message ?? "no_row",
      });
      skipped += 1;
      continue;
    }

    await admin.from("seed_log").insert({
      dedupe_key: post.dedupeKey,
      post_id: String(row.id),
      date_key: dateKey,
    });
    seen.set(post.dedupeKey, String(row.id));
    inserted += 1;
  }

  // Replies land only once their parent post exists.
  let commentCount = 0;
  for (const comment of comments as SeedComment[]) {
    if (seen.has(comment.dedupeKey)) continue;
    const parentPostId = seen.get(comment.parentDedupeKey);
    const userId = accountIds.get(comment.username);
    if (!parentPostId || !userId) continue;

    const { data: row, error } = await admin
      .from("post_comments")
      .insert({ post_id: parentPostId, user_id: userId, body: comment.body })
      .select("id")
      .single();

    if (error || !row?.id) continue;

    await admin.from("seed_log").insert({
      dedupe_key: comment.dedupeKey,
      comment_id: String(row.id),
      date_key: dateKey,
    });
    commentCount += 1;
  }

  return { dateKey, due: due.length, inserted, skipped, comments: commentCount };
}
