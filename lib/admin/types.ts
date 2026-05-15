export type AdminRole = "super_admin" | "admin" | "moderator";

export type AdminSession = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: AdminRole;
  permissions: string[];
};

export type AdminRoleRow = {
  user_id: string;
  role: AdminRole;
  permissions: string[];
  granted_by: string | null;
  notes: string | null;
  created_at: string;
  username?: string;
  display_name?: string;
  avatar_url?: string | null;
};

export type AdminStats = {
  total_users: number;
  active_users_24h: number;
  online_users: number;
  new_users_today: number;
  total_posts: number;
  total_messages: number;
  open_reports: number;
  banned_users: number;
};

export type AdminUserRow = {
  id: string;
  username: string;
  display_name: string;
  zodiac_sign: string;
  avatar_url: string | null;
  xp_total: number;
  follower_count: number;
  following_count: number;
  is_banned: boolean;
  is_verified: boolean;
  ban_reason: string | null;
  created_at: string;
  last_seen_at: string | null;
};

export type AdminReport = {
  id: string;
  reporter_id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  created_at: string;
  reporter?: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
};

export type AdminPost = {
  id: string;
  user_id: string;
  body: string;
  kind: string;
  like_count: number;
  comment_count: number;
  is_deleted: boolean;
  created_at: string;
  author_username?: string;
};

export type AdminAuditEntry = {
  id: string;
  admin_id: string;
  admin_username: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export type AdminGrowthPoint = {
  date: string;
  users: number;
  posts: number;
};

export type AdminZodiacCount = {
  sign: string;
  count: number;
};

export type UserModerationAction =
  | "ban"
  | "unban"
  | "suspend"
  | "unsuspend"
  | "mute"
  | "unmute"
  | "warn"
  | "verify"
  | "unverify"
  | "delete_account";

export type AdminReportAction =
  | "dismiss"
  | "resolve"
  | "reviewing"
  | "remove_content"
  | "ban_target";
