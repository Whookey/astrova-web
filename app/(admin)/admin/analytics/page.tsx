import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import {
  getAdminStats,
  getGrowthData,
  getZodiacDistribution,
  getTopUsersByXp,
} from "@/lib/admin/queries";
import { GrowthChart, ZodiacChart } from "@/components/admin/analytics-charts";

export const metadata: Metadata = { title: "Analitik" };
export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requireAdminAccess("moderator");

  const [stats, growthData, zodiacData, topUsers] = await Promise.all([
    getAdminStats(),
    getGrowthData(),
    getZodiacDistribution(),
    getTopUsersByXp(10),
  ]);

  const retentionRate =
    stats.total_users > 0
      ? ((stats.active_users_24h / stats.total_users) * 100).toFixed(1)
      : "0.0";

  const onlineRate =
    stats.total_users > 0
      ? ((stats.online_users / stats.total_users) * 100).toFixed(2)
      : "0.00";

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">Platform Analitikleri</span>
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Analitik</h1>
          <p className="admin-page__sub">Son 30 günlük platform büyümesi ve kullanım istatistikleri</p>
        </div>

        {/* KPI row */}
        <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
          <div className="admin-stat-card admin-stat-card--purple">
            <div className="admin-stat-card__label">Günlük Aktif Oran</div>
            <div className="admin-stat-card__value">{retentionRate}%</div>
            <div className="admin-stat-card__sub">son 24s / toplam kullanıcı</div>
          </div>
          <div className="admin-stat-card admin-stat-card--success">
            <div className="admin-stat-card__label">Anlık Çevrimiçi</div>
            <div className="admin-stat-card__value">{onlineRate}%</div>
            <div className="admin-stat-card__sub">toplam kullanıcının yüzdesi</div>
          </div>
          <div className="admin-stat-card">
            <div className="admin-stat-card__label">Toplam Mesaj</div>
            <div className="admin-stat-card__value">
              {stats.total_messages >= 1000
                ? (stats.total_messages / 1000).toFixed(1) + "K"
                : stats.total_messages}
            </div>
            <div className="admin-stat-card__sub">platform genelinde</div>
          </div>
          <div className="admin-stat-card">
            <div className="admin-stat-card__label">Toplam Gönderi</div>
            <div className="admin-stat-card__value">
              {stats.total_posts >= 1000
                ? (stats.total_posts / 1000).toFixed(1) + "K"
                : stats.total_posts}
            </div>
            <div className="admin-stat-card__sub">aktif içerik</div>
          </div>
        </div>

        {/* Charts row */}
        <div className="admin-grid-2" style={{ gap: 16, marginBottom: 16 }}>
          <div className="admin-panel">
            <div className="admin-panel__header">
              <span className="admin-panel__title">📈 Büyüme (Son 30 Gün)</span>
            </div>
            <div className="admin-panel__body">
              {growthData.length > 0 ? (
                <GrowthChart data={growthData} />
              ) : (
                <div className="admin-empty" style={{ padding: "24px 0" }}>
                  <div className="admin-empty__sub">Henüz veri yok</div>
                </div>
              )}
            </div>
          </div>

          <div className="admin-panel">
            <div className="admin-panel__header">
              <span className="admin-panel__title">♈ Burç Dağılımı</span>
            </div>
            <div className="admin-panel__body">
              {zodiacData.length > 0 ? (
                <ZodiacChart data={zodiacData} />
              ) : (
                <div className="admin-empty" style={{ padding: "24px 0" }}>
                  <div className="admin-empty__sub">Henüz veri yok</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Top users leaderboard */}
        <div className="admin-panel">
          <div className="admin-panel__header">
            <span className="admin-panel__title">🏆 XP Liderlik Tablosu</span>
          </div>
          <div style={{ padding: "8px 20px" }}>
            {topUsers.map((u, i) => (
              <div key={u.username} className="admin-leaderboard-item">
                <span
                  className={`admin-leaderboard-rank${
                    i < 3 ? ` admin-leaderboard-rank--${i + 1}` : ""
                  }`}
                >
                  #{i + 1}
                </span>
                <div className="admin-user-cell">
                  <div className="admin-user-cell__avatar">
                    {(u.display_name?.[0] ?? u.username?.[0] ?? "?").toLocaleUpperCase("tr-TR")}
                  </div>
                  <div>
                    <div className="admin-user-cell__name">{u.display_name}</div>
                    <div className="admin-user-cell__username">@{u.username}</div>
                  </div>
                </div>
                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
                  <span className="admin-leaderboard-xp">
                    {u.xp_total.toLocaleString("tr-TR")} XP
                  </span>
                  <a
                    href={`/u/${u.username}`}
                    target="_blank"
                    rel="noreferrer"
                    className="admin-btn admin-btn--ghost admin-btn--xs"
                  >
                    Profil
                  </a>
                </div>
              </div>
            ))}
            {topUsers.length === 0 && (
              <div className="admin-empty">
                <div className="admin-empty__sub">Henüz kullanıcı yok</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
