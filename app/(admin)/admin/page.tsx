import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import {
  getAdminStats,
  getAdminReports,
  getAdminAuditLog,
  getTopUsersByXp,
} from "@/lib/admin/queries";

export const metadata: Metadata = { title: "Dashboard" };

export const dynamic = "force-dynamic";

function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m}d önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}s önce`;
  return `${Math.floor(h / 24)}g önce`;
}

const reportReasonLabel: Record<string, string> = {
  spam: "Spam",
  harassment: "Taciz",
  hate_speech: "Nefret söylemi",
  misinformation: "Yanlış bilgi",
  violence: "Şiddet",
  nudity: "Müstehcenlik",
  other: "Diğer",
};

export default async function AdminDashboardPage() {
  await requireAdminAccess("moderator");

  const [stats, { reports }, { entries: auditEntries }, topUsers] =
    await Promise.all([
      getAdminStats(),
      getAdminReports(0, 5, "open"),
      getAdminAuditLog(0, 8),
      getTopUsersByXp(5),
    ]);

  const statCards = [
    { label: "Toplam Kullanıcı", value: fmt(stats.total_users), sub: "kayıtlı hesap", variant: "" },
    { label: "Aktif (24s)", value: fmt(stats.active_users_24h), sub: "son 24 saatte görüldü", variant: "purple" },
    { label: "Çevrimiçi", value: fmt(stats.online_users), sub: "son 5 dakikada aktif", variant: "success" },
    { label: "Bugün Kayıt", value: fmt(stats.new_users_today), sub: "bugün katıldı", variant: "gold" },
    { label: "Toplam Gönderi", value: fmt(stats.total_posts), sub: "silinmemiş gönderi", variant: "" },
    { label: "Mesajlar", value: fmt(stats.total_messages), sub: "toplam mesaj", variant: "" },
    { label: "Açık Rapor", value: fmt(stats.open_reports), sub: "inceleme bekliyor", variant: stats.open_reports > 0 ? "danger" : "" },
    { label: "Yasaklı", value: fmt(stats.banned_users), sub: "yasaklı hesap", variant: stats.banned_users > 0 ? "danger" : "" },
  ];

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">Dashboard</span>
        <span style={{ fontSize: 12, color: "var(--text-soft)" }}>
          {new Date().toLocaleDateString("tr-TR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </span>
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Genel Bakış</h1>
          <p className="admin-page__sub">Platform durumu ve son aktivite</p>
        </div>

        {/* Stats */}
        <div className="admin-stats-grid">
          {statCards.map((card) => (
            <div
              key={card.label}
              className={`admin-stat-card${card.variant ? ` admin-stat-card--${card.variant}` : ""}`}
            >
              <div className="admin-stat-card__label">{card.label}</div>
              <div className="admin-stat-card__value">{card.value}</div>
              <div className="admin-stat-card__sub">{card.sub}</div>
            </div>
          ))}
        </div>

        {/* Bottom panels */}
        <div className="admin-grid-2" style={{ gap: 16 }}>
          {/* Recent reports */}
          <div className="admin-panel">
            <div className="admin-panel__header">
              <span className="admin-panel__title">🚨 Bekleyen Raporlar</span>
              <a href="/admin/reports" className="admin-btn admin-btn--ghost admin-btn--xs">
                Tümünü gör
              </a>
            </div>
            {reports.length === 0 ? (
              <div className="admin-empty" style={{ padding: "32px 20px" }}>
                <div className="admin-empty__icon">✅</div>
                <div className="admin-empty__title">Bekleyen rapor yok</div>
              </div>
            ) : (
              <div style={{ padding: "8px 0" }}>
                {reports.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 20px",
                      borderBottom: "1px solid rgba(206,196,255,0.055)",
                    }}
                  >
                    <span
                      className="admin-badge admin-badge--danger"
                      style={{ flexShrink: 0 }}
                    >
                      {r.target_type}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, color: "var(--text)", fontWeight: 500 }}>
                        {reportReasonLabel[r.reason] ?? r.reason}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-soft)" }}>
                        {r.reporter?.username
                          ? `@${r.reporter.username} tarafından • `
                          : ""}
                        {timeAgo(r.created_at)}
                      </div>
                    </div>
                    <a
                      href="/admin/reports"
                      className="admin-btn admin-btn--ghost admin-btn--xs"
                    >
                      İncele
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top users */}
          <div className="admin-panel">
            <div className="admin-panel__header">
              <span className="admin-panel__title">⭐ En Aktif Kullanıcılar</span>
              <a href="/admin/users" className="admin-btn admin-btn--ghost admin-btn--xs">
                Tümünü gör
              </a>
            </div>
            <div style={{ padding: "8px 0" }}>
              {topUsers.map((u, i) => (
                <div key={u.username} className="admin-leaderboard-item" style={{ padding: "8px 20px" }}>
                  <span className={`admin-leaderboard-rank admin-leaderboard-rank--${i + 1}`}>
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
                  <span className="admin-leaderboard-xp">{fmt(u.xp_total)} XP</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Audit log */}
        {auditEntries.length > 0 && (
          <div className="admin-panel" style={{ marginTop: 16 }}>
            <div className="admin-panel__header">
              <span className="admin-panel__title">📋 Son Admin Eylemleri</span>
              <a href="/admin/audit" className="admin-btn admin-btn--ghost admin-btn--xs">
                Tüm günlük
              </a>
            </div>
            <div style={{ padding: "4px 20px" }}>
              {auditEntries.map((entry) => (
                <div key={entry.id} className="admin-audit-entry">
                  <div className="admin-audit-entry__dot" />
                  <div className="admin-audit-entry__content">
                    <div className="admin-audit-entry__action">
                      <strong>@{entry.admin_username}</strong> → {entry.action}
                      {entry.target_id && (
                        <span style={{ color: "var(--text-soft)" }}>
                          {" "}
                          ({entry.target_type}: {entry.target_id.slice(0, 8)}…)
                        </span>
                      )}
                    </div>
                    <div className="admin-audit-entry__meta">{timeAgo(entry.created_at)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
