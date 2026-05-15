import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import { getAdminAuditLog } from "@/lib/admin/queries";

export const metadata: Metadata = { title: "Denetim Günlüğü" };
export const dynamic = "force-dynamic";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m}dk önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}sa önce`;
  return `${Math.floor(h / 24)}g önce`;
}

function actionIcon(action: string) {
  if (action.includes("ban")) return "🚫";
  if (action.includes("unban")) return "✅";
  if (action.includes("verify")) return "✓";
  if (action.includes("delete")) return "🗑";
  if (action.includes("warn")) return "⚠️";
  if (action.includes("report")) return "🚨";
  if (action.includes("post")) return "📄";
  return "📋";
}

export default async function AdminAuditPage() {
  await requireAdminAccess("admin");

  const { entries, total } = await getAdminAuditLog(0, 100);

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">Denetim Günlüğü</span>
        <span className="admin-badge admin-badge--muted" style={{ fontSize: 11 }}>
          {total.toLocaleString("tr-TR")} kayıt
        </span>
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Denetim Günlüğü</h1>
          <p className="admin-page__sub">
            Tüm admin eylemlerinin kayıtları. Hesap verebilirlik ve güvenlik denetimi için.
          </p>
        </div>

        <div className="admin-panel">
          <div style={{ padding: "8px 20px" }}>
            {entries.length === 0 ? (
              <div className="admin-empty">
                <div className="admin-empty__icon">📋</div>
                <div className="admin-empty__title">Henüz eylem yok</div>
                <div className="admin-empty__sub">Admin eylemleri burada görünecek</div>
              </div>
            ) : (
              entries.map((entry) => (
                <div key={entry.id} className="admin-audit-entry">
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      background: "rgba(132, 101, 255, 0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 14,
                      flexShrink: 0,
                    }}
                  >
                    {actionIcon(entry.action)}
                  </div>
                  <div className="admin-audit-entry__content">
                    <div className="admin-audit-entry__action">
                      <strong style={{ color: "var(--purple-soft)" }}>
                        @{entry.admin_username}
                      </strong>{" "}
                      →{" "}
                      <span
                        style={{
                          background: "rgba(132, 101, 255, 0.1)",
                          padding: "1px 6px",
                          borderRadius: 6,
                          fontSize: 12,
                          color: "var(--text)",
                        }}
                      >
                        {entry.action}
                      </span>
                      {entry.target_type && (
                        <span style={{ color: "var(--text-soft)", fontSize: 12 }}>
                          {" "}
                          • {entry.target_type}:{" "}
                          <code style={{ fontSize: 11, opacity: 0.7 }}>
                            {entry.target_id?.slice(0, 12)}…
                          </code>
                        </span>
                      )}
                    </div>
                    <div className="admin-audit-entry__meta">
                      {timeAgo(entry.created_at)}
                      {Object.keys(entry.details).length > 0 && (
                        <span style={{ marginLeft: 8, opacity: 0.7 }}>
                          {Object.entries(entry.details)
                            .map(([k, v]) => `${k}: ${String(v)}`)
                            .join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                  <span style={{ fontSize: 11, color: "var(--text-soft)", whiteSpace: "nowrap" }}>
                    {new Date(entry.created_at).toLocaleDateString("tr-TR")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
