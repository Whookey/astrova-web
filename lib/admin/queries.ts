import { createAdminSupabaseClient } from "@/lib/admin/client";
import type {
  AdminStats,
  AdminUserRow,
  AdminReport,
  AdminAuditEntry,
  AdminGrowthPoint,
  AdminZodiacCount,
  AdminRoleRow,
  AdminPost,
} from "@/lib/admin/types";

export async function getAdminStats(): Promise<AdminStats> {
  const db = createAdminSupabaseClient();
  if (!db) {
    return {
      total_users: 0,
      active_users_24h: 0,
      online_users: 0,
      new_users_today: 0,
      total_posts: 0,
      total_messages: 0,
      open_reports: 0,
      banned_users: 0,
    };
  }

  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).toISOString();

  const [
    { count: totalUsers },
    { count: activeUsers },
    { count: onlineUsers },
    { count: newToday },
    { count: totalPosts },
    { count: totalMessages },
    { count: openReports },
    { count: bannedUsers },
  ] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }),
    db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("last_seen_at", yesterday),
    db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("last_seen_at", fiveMinAgo),
    db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", todayStart),
    db
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("is_deleted", false),
    db.from("messages").select("id", { count: "exact", head: true }),
    db
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_banned", true),
  ]);

  return {
    total_users: totalUsers ?? 0,
    active_users_24h: activeUsers ?? 0,
    online_users: onlineUsers ?? 0,
    new_users_today: newToday ?? 0,
    total_posts: totalPosts ?? 0,
    total_messages: totalMessages ?? 0,
    open_reports: openReports ?? 0,
    banned_users: bannedUsers ?? 0,
  };
}

export async function getAdminUsers(
  page = 0,
  pageSize = 25,
  search = "",
  filter: "all" | "banned" | "verified" = "all",
): Promise<{ users: AdminUserRow[]; total: number }> {
  const db = createAdminSupabaseClient();
  if (!db) return { users: [], total: 0 };

  let query = db
    .from("profiles")
    .select(
      "id,username,display_name,zodiac_sign,avatar_url,xp_total,follower_count,following_count,is_banned,is_verified,ban_reason,created_at,last_seen_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);

  if (search.trim()) {
    // Escape PostgREST .or() structural chars (,()*) so admin search input
    // cannot inject extra filter conditions. Also strip % so wildcard ilike
    // remains anchored to the typed substring.
    const s = search.trim().replace(/[,()*%]/g, "");
    if (s) {
      query = query.or(`username.ilike.%${s}%,display_name.ilike.%${s}%`);
    }
  }
  if (filter === "banned") query = query.eq("is_banned", true);
  if (filter === "verified") query = query.eq("is_verified", true);

  const { data, count } = await query;

  return {
    users: (data ?? []).map((row) => ({
      id: String(row.id ?? ""),
      username: String(row.username ?? ""),
      display_name: String(row.display_name ?? ""),
      zodiac_sign: String(row.zodiac_sign ?? ""),
      avatar_url: (row.avatar_url as string | null) ?? null,
      xp_total: Number(row.xp_total ?? 0),
      follower_count: Number(row.follower_count ?? 0),
      following_count: Number(row.following_count ?? 0),
      is_banned: Boolean(row.is_banned ?? false),
      is_verified: Boolean(row.is_verified ?? false),
      ban_reason: (row.ban_reason as string | null) ?? null,
      created_at: String(row.created_at ?? ""),
      last_seen_at: (row.last_seen_at as string | null) ?? null,
    })),
    total: count ?? 0,
  };
}

export async function getAdminReports(
  page = 0,
  pageSize = 20,
  status = "open",
): Promise<{ reports: AdminReport[]; total: number }> {
  const db = createAdminSupabaseClient();
  if (!db) return { reports: [], total: 0 };

  const { data, count } = await db
    .from("reports")
    .select(
      "id,reporter_id,target_type,target_id,reason,details,status,created_at",
      { count: "exact" },
    )
    .eq("status", status)
    .order("created_at", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);

  const rows = data ?? [];
  const reporterIds = [
    ...new Set(
      rows.map((r) => String(r.reporter_id ?? "")).filter(Boolean),
    ),
  ];

  const reporterMap = new Map<
    string,
    { username: string; display_name: string; avatar_url: string | null }
  >();

  if (reporterIds.length > 0) {
    const { data: reporters } = await db
      .from("profiles")
      .select("id,username,display_name,avatar_url")
      .in("id", reporterIds);

    for (const r of reporters ?? []) {
      reporterMap.set(String(r.id ?? ""), {
        username: String(r.username ?? ""),
        display_name: String(r.display_name ?? ""),
        avatar_url: (r.avatar_url as string | null) ?? null,
      });
    }
  }

  return {
    reports: rows.map((row) => ({
      id: String(row.id ?? ""),
      reporter_id: String(row.reporter_id ?? ""),
      target_type: String(row.target_type ?? ""),
      target_id: String(row.target_id ?? ""),
      reason: String(row.reason ?? ""),
      details: (row.details as string | null) ?? null,
      status: String(row.status ?? "open") as AdminReport["status"],
      created_at: String(row.created_at ?? ""),
      reporter: reporterMap.get(String(row.reporter_id ?? "")) ?? null,
    })),
    total: count ?? 0,
  };
}

export async function getAdminAuditLog(
  page = 0,
  pageSize = 50,
): Promise<{ entries: AdminAuditEntry[]; total: number }> {
  const db = createAdminSupabaseClient();
  if (!db) return { entries: [], total: 0 };

  const { data, count } = await db
    .from("admin_audit_log")
    .select(
      "id,admin_id,admin_username,action,target_type,target_id,details,created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);

  return {
    entries: (data ?? []).map((row) => ({
      id: String(row.id ?? ""),
      admin_id: String(row.admin_id ?? ""),
      admin_username: String(row.admin_username ?? ""),
      action: String(row.action ?? ""),
      target_type: (row.target_type as string | null) ?? null,
      target_id: (row.target_id as string | null) ?? null,
      details: (row.details as Record<string, unknown>) ?? {},
      created_at: String(row.created_at ?? ""),
    })),
    total: count ?? 0,
  };
}

export async function getGrowthData(): Promise<AdminGrowthPoint[]> {
  const db = createAdminSupabaseClient();
  if (!db) return [];

  const thirtyDaysAgo = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [{ data: users }, { data: posts }] = await Promise.all([
    db
      .from("profiles")
      .select("created_at")
      .gte("created_at", thirtyDaysAgo)
      .order("created_at"),
    db
      .from("posts")
      .select("created_at")
      .gte("created_at", thirtyDaysAgo)
      .eq("is_deleted", false)
      .order("created_at"),
  ]);

  const byDate = new Map<string, { users: number; posts: number }>();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    byDate.set(key, { users: 0, posts: 0 });
  }

  for (const u of users ?? []) {
    const key = String(u.created_at ?? "").slice(0, 10);
    const entry = byDate.get(key);
    if (entry) entry.users++;
  }
  for (const p of posts ?? []) {
    const key = String(p.created_at ?? "").slice(0, 10);
    const entry = byDate.get(key);
    if (entry) entry.posts++;
  }

  return Array.from(byDate.entries()).map(([date, counts]) => ({
    date,
    ...counts,
  }));
}

export async function getZodiacDistribution(): Promise<AdminZodiacCount[]> {
  const db = createAdminSupabaseClient();
  if (!db) return [];

  const { data } = await db.from("profiles").select("zodiac_sign");
  if (!data) return [];

  const counts = new Map<string, number>();
  for (const row of data) {
    const sign = String(row.zodiac_sign ?? "unknown");
    counts.set(sign, (counts.get(sign) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([sign, count]) => ({ sign, count }))
    .sort((a, b) => b.count - a.count);
}

export async function getTopUsersByXp(
  limit = 10,
): Promise<
  { username: string; display_name: string; xp_total: number; avatar_url: string | null }[]
> {
  const db = createAdminSupabaseClient();
  if (!db) return [];

  const { data } = await db
    .from("profiles")
    .select("username,display_name,xp_total,avatar_url")
    .eq("is_banned", false)
    .order("xp_total", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => ({
    username: String(row.username ?? ""),
    display_name: String(row.display_name ?? ""),
    xp_total: Number(row.xp_total ?? 0),
    avatar_url: (row.avatar_url as string | null) ?? null,
  }));
}

export async function getAdminRoles(): Promise<AdminRoleRow[]> {
  const db = createAdminSupabaseClient();
  if (!db) return [];

  const { data: roles } = await db
    .from("admin_roles")
    .select("user_id,role,permissions,granted_by,notes,created_at")
    .order("created_at", { ascending: false });

  if (!roles || roles.length === 0) return [];

  const userIds = roles.map((r) => String(r.user_id ?? "")).filter(Boolean);
  const { data: profiles } = await db
    .from("profiles")
    .select("id,username,display_name,avatar_url")
    .in("id", userIds);

  const profileMap = new Map(
    (profiles ?? []).map((p) => [String(p.id ?? ""), p]),
  );

  return roles.map((row) => {
    const profile = profileMap.get(String(row.user_id ?? ""));
    return {
      user_id: String(row.user_id ?? ""),
      role: row.role as AdminRoleRow["role"],
      permissions: (row.permissions as string[]) ?? [],
      granted_by: (row.granted_by as string | null) ?? null,
      notes: (row.notes as string | null) ?? null,
      created_at: String(row.created_at ?? ""),
      username: profile ? String(profile.username ?? "") : undefined,
      display_name: profile ? String(profile.display_name ?? "") : undefined,
      avatar_url: profile
        ? ((profile.avatar_url as string | null) ?? null)
        : undefined,
    };
  });
}

export async function getAdminPosts(
  page = 0,
  pageSize = 25,
  showDeleted = false,
): Promise<{ posts: AdminPost[]; total: number }> {
  const db = createAdminSupabaseClient();
  if (!db) return { posts: [], total: 0 };

  type AdminPostRow = {
    id: unknown;
    user_id: unknown;
    body: unknown;
    kind: unknown;
    like_count: unknown;
    comment_count: unknown;
    is_deleted: unknown;
    created_at: unknown;
  };

  let query = db
    .from("posts")
    .select("id,user_id,body,kind,like_count,comment_count,is_deleted,created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);

  if (!showDeleted) query = query.eq("is_deleted", false);

  const { data, count } = await query;

  const rows = (data ?? []) as AdminPostRow[];
  const userIds = [...new Set(rows.map((r) => String(r.user_id ?? "")).filter(Boolean))];
  const usernameMap = new Map<string, string>();

  if (userIds.length > 0) {
    const { data: profiles } = await db
      .from("profiles")
      .select("id,username")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      usernameMap.set(String(p.id ?? ""), String(p.username ?? ""));
    }
  }

  return {
    posts: rows.map((row) => ({
      id: String(row.id ?? ""),
      user_id: String(row.user_id ?? ""),
      body: String(row.body ?? ""),
      kind: String(row.kind ?? "text"),
      like_count: Number(row.like_count ?? 0),
      comment_count: Number(row.comment_count ?? 0),
      is_deleted: Boolean(row.is_deleted ?? false),
      created_at: String(row.created_at ?? ""),
      author_username: usernameMap.get(String(row.user_id ?? "")),
    })),
    total: count ?? 0,
  };
}
