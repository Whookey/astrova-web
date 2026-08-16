import type { SupabaseClient } from "@supabase/supabase-js";
import type { AstroPost, AstroProfile, AstroProfileDetails } from "@/lib/domain/astrova";
import {
  deriveBadgePreview,
  showcasedBadgeIdFromUnlocks,
  starLevelForPoints,
} from "@/lib/profile/derived";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type ProfileRow = Record<string, unknown>;

function mapProfile(row: ProfileRow): AstroProfile {
  const xpTotal = Number(row.xp_total ?? 0);
  return {
    id: String(row.id ?? ""),
    username: String(row.username ?? "astrova"),
    display_name: String(row.display_name ?? "Astrova kullanıcısı"),
    birth_date: (row.birth_date as string | null | undefined) ?? null,
    zodiac_sign: String(row.zodiac_sign ?? "leo") as AstroProfile["zodiac_sign"],
    bio: (row.bio as string | null | undefined) ?? null,
    avatar_url: (row.avatar_url as string | null | undefined) ?? null,
    xp_total: xpTotal,
    follower_count: Number(row.follower_count ?? 0),
    following_count: Number(row.following_count ?? 0),
    friend_count: Number(row.friend_count ?? 0),
    total_stars:
      row.total_stars === null || row.total_stars === undefined
        ? null
        : Number(row.total_stars),
    star_level: Number(row.star_level ?? starLevelForPoints(xpTotal)),
    created_at: (row.created_at as string | undefined) ?? undefined,
    updated_at: (row.updated_at as string | undefined) ?? undefined,
    username_updated_at:
      (row.username_updated_at as string | undefined) ?? undefined,
    daily_streak: Number(row.daily_streak ?? 0),
    cosmetic_unlocks: Array.isArray(row.cosmetic_unlocks)
      ? row.cosmetic_unlocks.map((item) => String(item))
      : [],
    is_official: row.is_official === true,
  };
}

async function getAcceptedFriendCountMap(
  supabase: SupabaseClient,
  userIds: string[],
) {
  const uniqueIds = [...new Set(userIds)].filter(Boolean);
  if (uniqueIds.length === 0) {
    return new Map<string, number>();
  }

  const { data } = await supabase
    .from("friendships")
    .select("requester_id,addressee_id")
    .eq("status", "accepted")
    .or(
      `requester_id.in.(${uniqueIds.join(",")}),addressee_id.in.(${uniqueIds.join(",")})`,
    );

  const counts = new Map<string, number>();
  for (const userId of uniqueIds) {
    counts.set(userId, 0);
  }

  for (const row of data ?? []) {
    const requesterId = String(row.requester_id ?? "");
    const addresseeId = String(row.addressee_id ?? "");
    if (counts.has(requesterId)) {
      counts.set(requesterId, (counts.get(requesterId) ?? 0) + 1);
    }
    if (counts.has(addresseeId)) {
      counts.set(addresseeId, (counts.get(addresseeId) ?? 0) + 1);
    }
  }

  return counts;
}

async function getPrivateGameStats(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from("game_progress")
    .select("stars,best_score")
    .eq("user_id", userId);

  const rows = data ?? [];
  const totalStars = rows.reduce((sum, row) => sum + Number(row.stars ?? 0), 0);
  const completedLevels = rows.filter((row) => Number(row.stars ?? 0) > 0).length;
  const highScore = rows.reduce(
    (best, row) => Math.max(best, Number(row.best_score ?? 0)),
    0,
  );

  return {
    totalStars,
    completedLevels,
    highScore,
  };
}

async function getPublicCommunityCounts(supabase: SupabaseClient, userId: string) {
  const [{ count: postCount }, { count: commentCount }, { count: likeCount }] =
    await Promise.all([
      supabase
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase
        .from("post_comments")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase
        .from("post_likes")
        .select("post_id", { count: "exact", head: true })
        .eq("user_id", userId),
    ]);

  return {
    publicPostCount: postCount ?? 0,
    communityInteractionCount:
      (postCount ?? 0) + (commentCount ?? 0) + (likeCount ?? 0),
  };
}

async function getOwnerChallengeCount(supabase: SupabaseClient, userId: string) {
  const { count } = await supabase
    .from("challenges")
    .select("id", { count: "exact", head: true })
    .eq("challenger_id", userId);

  return count ?? 0;
}

async function getFriendshipStatus(
  supabase: SupabaseClient,
  viewerId: string | null,
  profileId: string,
): Promise<AstroProfileDetails["friendship_status"]> {
  if (!viewerId || viewerId === profileId) {
    return "none";
  }

  const { data } = await supabase
    .from("friendships")
    .select("requester_id,addressee_id,status")
    .or(
      `and(requester_id.eq.${viewerId},addressee_id.eq.${profileId}),and(requester_id.eq.${profileId},addressee_id.eq.${viewerId})`,
    )
    .limit(1)
    .maybeSingle();

  if (!data?.status) {
    return "none";
  }

  if (data.status === "accepted") {
    return "friends";
  }

  if (data.status === "pending") {
    return String(data.requester_id) === viewerId
      ? "outgoing_pending"
      : "incoming_pending";
  }

  return "none";
}

async function buildProfileDetails(
  supabase: SupabaseClient,
  profile: AstroProfile,
  viewerId: string | null,
) {
  const isViewerOwner = viewerId === profile.id;

  // Run public counts + friendship status in parallel — independent queries.
  const [publicCounts, friendshipStatus] = await Promise.all([
    getPublicCommunityCounts(supabase, profile.id),
    getFriendshipStatus(supabase, viewerId, profile.id),
  ]);

  let totalStars = profile.total_stars;
  let completedLevels: number | null = null;
  let highScore: number | null = null;
  let createdChallengeCount: number | null = null;

  if (isViewerOwner) {
    // Game stats and challenge count are also independent — run in parallel.
    const [privateStats, challengeCount] = await Promise.all([
      getPrivateGameStats(supabase, profile.id),
      getOwnerChallengeCount(supabase, profile.id),
    ]);
    totalStars = privateStats.totalStars;
    completedLevels = privateStats.completedLevels;
    highScore = privateStats.highScore;
    createdChallengeCount = challengeCount;
  }

  const badgePreview = deriveBadgePreview({
    totalStars,
    completedLevels,
    highScore,
    dailyStreak: profile.daily_streak ?? 0,
    communityInteractionCount: publicCounts.communityInteractionCount,
    createdChallengeCount,
  });

  return {
    ...profile,
    is_viewer_owner: isViewerOwner,
    friendship_status: friendshipStatus,
    total_stars: totalStars,
    completed_levels: completedLevels,
    high_score: highScore,
    badge_preview: badgePreview,
    showcased_badge_id: showcasedBadgeIdFromUnlocks(profile.cosmetic_unlocks),
    public_post_count: publicCounts.publicPostCount,
    created_challenge_count: createdChallengeCount,
    community_interaction_count: publicCounts.communityInteractionCount,
  } satisfies AstroProfileDetails;
}

async function withFriendCounts(
  supabase: SupabaseClient,
  rows: ProfileRow[],
) {
  const profiles = rows.map((row) => mapProfile(row));
  const friendCounts = await getAcceptedFriendCountMap(
    supabase,
    profiles.map((profile) => profile.id),
  );

  return profiles.map((profile) => ({
    ...profile,
    friend_count: friendCounts.get(profile.id) ?? 0,
  }));
}

export async function getCurrentUserProfile() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data } = await supabase
    .from("profiles")
    .select(
      "id,username,display_name,birth_date,zodiac_sign,bio,avatar_url,xp_total,follower_count,following_count,is_official",
    )
    .eq("id", user.id)
    .limit(1)
    .maybeSingle();

  if (!data) {
    return null;
  }

  const [profile] = await withFriendCounts(supabase, [data]);
  return profile ?? null;
}

export async function getCurrentUserProfileDetails() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data } = await supabase
    .from("profiles")
    .select(
      "id,username,display_name,birth_date,zodiac_sign,bio,avatar_url,xp_total,follower_count,following_count,created_at,updated_at,username_updated_at,daily_streak,cosmetic_unlocks",
    )
    .eq("id", user.id)
    .limit(1)
    .maybeSingle();

  if (!data) {
    return null;
  }

  const [profile] = await withFriendCounts(supabase, [data]);
  if (!profile) {
    return null;
  }

  return buildProfileDetails(supabase, profile, user.id);
}

export async function getProfileByUsername(username: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const { data } = await supabase
    .from("profiles")
    .select(
      "id,username,display_name,birth_date,zodiac_sign,bio,avatar_url,xp_total,follower_count,following_count,created_at,updated_at,username_updated_at,daily_streak,cosmetic_unlocks",
    )
    .eq("username", username.trim().toLowerCase())
    .limit(1)
    .maybeSingle();

  if (!data) {
    return null;
  }

  const [profile] = await withFriendCounts(supabase, [data]);
  return profile ?? null;
}

export async function getPublicProfileDetails(username: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const profile = await getProfileByUsername(username);
  if (!profile) {
    return null;
  }

  return buildProfileDetails(supabase, profile, user?.id ?? null);
}

export async function getProfilesByIds(
  supabase: SupabaseClient,
  userIds: string[],
) {
  if (userIds.length === 0) {
    return new Map<string, AstroProfile>();
  }

  const ids = [...new Set(userIds)];
  const baseColumns =
    "id,username,display_name,birth_date,zodiac_sign,bio,avatar_url,xp_total,follower_count,following_count";

  // is_official arrives with the community-seeding migration. Selecting a
  // column that does not exist fails the whole query, which would take the
  // entire feed down if the code shipped before the migration ran — so fall
  // back to the base column list instead of hard-depending on deploy order.
  const withFlag = await supabase
    .from("profiles")
    .select(`${baseColumns},is_official`)
    .in("id", ids);

  let rows: ProfileRow[] = withFlag.data ?? [];

  if (withFlag.error?.code === "42703") {
    const fallback = await supabase.from("profiles").select(baseColumns).in("id", ids);
    rows = fallback.data ?? [];
  }

  const profiles = await withFriendCounts(supabase, rows);
  return new Map(profiles.map((profile) => [profile.id, profile] as const));
}

export async function getPostsForProfile(username: string): Promise<AstroPost[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return [];
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const profile = await getProfileByUsername(username);
  if (!profile) {
    return [];
  }

  const { data } = await supabase
    .from("posts")
    .select(
      "id,user_id,body,kind,image_urls,like_count,comment_count,created_at,updated_at,room_zodiac_sign,prompt_title,prompt_body,repost_of_id",
    )
    .eq("user_id", profile.id)
    // Soft-deleted posts stay in the table for moderation; the feed and the
    // single-post page already exclude them and the profile must match, or a
    // user's "deleted" post keeps showing on their own page.
    .eq("is_deleted", false)
    .order("created_at", { ascending: false })
    .limit(24);

  const rows = data ?? [];
  const postIds = rows.map((row) => String(row.id ?? "")).filter(Boolean);
  let likedIds = new Set<string>();

  if (user?.id && postIds.length > 0) {
    const { data: likes } = await supabase
      .from("post_likes")
      .select("post_id")
      .eq("user_id", user.id)
      .in("post_id", postIds);

    likedIds = new Set((likes ?? []).map((row) => String(row.post_id ?? "")));
  }

  return rows.map((row) => ({
    id: String(row.id ?? ""),
    user_id: String(row.user_id ?? ""),
    body: String(row.body ?? ""),
    kind: String(row.kind ?? "text"),
    image_urls: Array.isArray(row.image_urls)
      ? row.image_urls.map((item) => String(item))
      : [],
    like_count: Number(row.like_count ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    liked_by_viewer: likedIds.has(String(row.id ?? "")),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
    room_zodiac_sign: (row.room_zodiac_sign as string | null | undefined) ?? null,
    prompt_title: (row.prompt_title as string | null | undefined) ?? null,
    prompt_body: (row.prompt_body as string | null | undefined) ?? null,
    repost_of_id: (row.repost_of_id as string | null | undefined) ?? null,
    author: profile,
  }));
}

export async function getFriendsForProfile(
  username: string,
  limit = 24,
): Promise<AstroProfile[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return [];
  }

  const profile = await getProfileByUsername(username);
  if (!profile) {
    return [];
  }

  const { data } = await supabase
    .from("friendships")
    .select("requester_id,addressee_id")
    .eq("status", "accepted")
    .or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`)
    .limit(Math.max(1, Math.min(80, limit)));

  const friendIds = [...new Set((data ?? []).map((row) => {
    const requesterId = String(row.requester_id ?? "");
    const addresseeId = String(row.addressee_id ?? "");
    return requesterId === profile.id ? addresseeId : requesterId;
  }).filter(Boolean))];

  if (friendIds.length === 0) {
    return [];
  }

  const profilesById = await getProfilesByIds(supabase, friendIds);
  return friendIds
    .map((id) => profilesById.get(id))
    .filter((item): item is AstroProfile => Boolean(item))
    .slice(0, limit);
}

export async function getDiscoverProfiles(limit = 5): Promise<AstroProfile[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return [];
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let query = supabase
    .from("profiles")
    .select(
      "id,username,display_name,birth_date,zodiac_sign,bio,avatar_url,xp_total,follower_count,following_count,is_official",
    )
    .order("xp_total", { ascending: false })
    .limit(limit + 1);

  if (user?.id) {
    query = query.neq("id", user.id);
  }

  const { data } = await query;
  const profiles = await withFriendCounts(supabase, data ?? []);
  return profiles.slice(0, limit);
}
