export const zodiacSigns = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
] as const;

export type ZodiacSign = (typeof zodiacSigns)[number];

export type AstroProfile = {
  id: string;
  username: string;
  display_name: string;
  birth_date?: string | null;
  zodiac_sign: ZodiacSign;
  bio: string | null;
  avatar_url: string | null;
  xp_total: number;
  follower_count: number;
  following_count: number;
  friend_count: number;
  total_stars: number | null;
  star_level: number;
  created_at?: string;
  updated_at?: string;
  username_updated_at?: string;
  daily_streak?: number;
  cosmetic_unlocks?: string[];
  // Editorial/curated account. Surfaced as a visible badge so readers can tell
  // Astrova's own posts from a member's.
  is_official?: boolean;
};

export type AstroPost = {
  id: string;
  user_id: string;
  body: string;
  kind: string;
  image_urls: string[];
  like_count: number;
  comment_count: number;
  liked_by_viewer?: boolean;
  created_at: string;
  updated_at: string;
  room_zodiac_sign: string | null;
  prompt_title: string | null;
  prompt_body: string | null;
  repost_of_id?: string | null;
  author?: AstroProfile | null;
};

export type AstroFeedPage = {
  posts: AstroPost[];
  hasMore: boolean;
  nextOffset: number;
};

export type AstroComment = {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
  parent_id: string | null;
  author?: AstroProfile | null;
};

export type AstroCommentPage = {
  comments: AstroComment[];
  hasMore: boolean;
  nextOffset: number;
};

export type AstroNotification = {
  id: string;
  user_id: string;
  kind: string;
  actor_id: string | null;
  target_type: string | null;
  target_id: string | null;
  body: string | null;
  read_at: string | null;
  created_at: string;
  actor?: Pick<AstroProfile, "username" | "display_name" | "avatar_url"> | null;
};

export type BadgePreview = {
  id: string;
  title: string;
  description: string;
};

export type AstroProfileDetails = AstroProfile & {
  is_viewer_owner: boolean;
  friendship_status: "none" | "outgoing_pending" | "incoming_pending" | "friends";
  completed_levels: number | null;
  high_score: number | null;
  badge_preview: BadgePreview[];
  showcased_badge_id: string | null;
  public_post_count: number;
  created_challenge_count: number | null;
  community_interaction_count: number;
};

export type BlockedUser = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

export type DailyHoroscopeSummary = {
  zodiac_sign: ZodiacSign;
  date: string;
  headline: string | null;
  short_summary: string | null;
  energy_hint: string | null;
  is_fallback?: boolean;
};

export type DailyHoroscopeAnalysis = {
  user_id: string;
  date_key: string;
  zodiac_sign: ZodiacSign;
  analysis_type?: "free" | "premium";
  summary?: string;
  general: string;
  love: string;
  money: string;
  career: string;
  social: string;
  advice: string;
  lucky_time?: string;
  compatible_energy?: string;
  watch_out?: string;
  generated_at: string;
};

export type ZodiacRoomSummary = {
  sign: ZodiacSign;
  name: string;
  description: string;
  todayPreview: string | null;
  postCount: number | null;
};

export type SharedDailyAnalysis = {
  zodiac_sign: ZodiacSign;
  date_key: string;
  summary?: string;
  general: string;
  love: string;
  money: string;
  career: string;
  social: string;
  advice: string;
  lucky_time?: string;
  compatible_energy?: string;
  watch_out?: string;
  generated_at: string;
};

// Shared daily zodiac analysis — one per (date_key, zodiac_sign), all users see the same.
export type ZodiacDailyAnalysis = {
  id: string;
  date_key: string;
  zodiac_sign: ZodiacSign;
  energy: string;          // Günün Enerjisi
  love: string;            // Aşk
  career: string;          // Kariyer
  social: string;          // Sosyal Hayat
  mood: string;            // Ruh Hali
  advice: string;          // Günlük Tavsiye
  lucky_color?: string;
  lucky_time?: string;
  lucky_number?: string;
  compatible_sign?: string;
  generated_at: string;
};
