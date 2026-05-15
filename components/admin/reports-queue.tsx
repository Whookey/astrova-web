"use client";

import { useState, useCallback, useTransition } from "react";
import type { AdminReport } from "@/lib/admin/types";

type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

const reasonLabels: Record<string, string> = {
  spam: "Spam",
  harassment: "Taciz",
  hate_speech: "Nefret söylemi",
  misinformation: "Yanlış bilgi",
  violence: "Şiddet",
  nudity: "Müstehcenlik",
  other: "Diğer",
};

const targetTypeLabel: Record<string, string> = {
  post: "Gönderi",
  comment: "Yorum",
  profile: "Profil",
};

const tabs: { key: ReportStatus; label: string }[] = [
  { key: "open", label: "Açık" },
  { key: "reviewing", label: "İnceleniyor" },
  { key: "resolved", label: "Çözüldü" },
  { key: "dismissed", label: "Reddedildi" },
];

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m}d önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}s önce`;
  return `${Math.floor(h / 24)}g önce`;
}

export function ReportsQueue({
  initialReports,
  initialTotal,
}: {
  initialReports: AdminReport[];
  initialTotal: number;
}) {
  const [reports, setReports] = useState<AdminReport[]>(initialReports);
  const [total, setTotal] = useState(initialTotal);
  const [activeTab, setActiveTab] = useState<ReportStatus>("open");
  const [page, setPage] = useState(0);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();
  const PAGE_SIZE = 20;

  const showToast = useCallback((msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadReports = useCallback(
    (status: ReportStatus, nextPage: number) => {
      startTransition(async () => {
        const params = new URLSearchParams({
          status,
          page: String(nextPage),
        });
        const res = await fetch(`/api/admin/reports?${params}`);
        if (res.ok) {
          const json = await res.json() as { data: { reports: AdminReport[]; total: number } };
          setReports(json.data.reports);
          setTotal(json.data.total);
          setPage(nextPage);
        }
      });
    },
    [],
  );

  const handleTabChange = useCallback(
    (tab: ReportStatus) => {
      setActiveTab(tab);
      loadReports(tab, 0);
    },
    [loadReports],
  );

  const handleAction = useCallback(
    async (reportId: string, action: string) => {
      const res = await fetch(`/api/admin/reports/${reportId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const json = await res.json() as { success: boolean; error?: { message: string } };
      if (json.success) {
        showToast("İşlem başarılı", true);
        loadReports(activeTab, page);
      } else {
        showToast(json.error?.message ?? "Hata oluştu", false);
      }
    },
    [activeTab, page, loadReports, showToast],
  );

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      {/* Tabs */}
      <div className="admin-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`admin-tab${activeTab === tab.key ? " admin-tab--active" : ""}`}
            onClick={() => handleTabChange(tab.key)}
          >
            {tab.label}
            {activeTab === tab.key && (
              <span className="admin-tab__count">{total}</span>
            )}
          </button>
        ))}
      </div>

      {/* Reports list */}
      {isPending ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="admin-report-card">
              <div className="admin-skeleton" style={{ height: 14, width: "60%", marginBottom: 8 }} />
              <div className="admin-skeleton" style={{ height: 12, width: "40%" }} />
            </div>
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="admin-empty">
          <div className="admin-empty__icon">
            {activeTab === "open" ? "✅" : "📋"}
          </div>
          <div className="admin-empty__title">
            {activeTab === "open"
              ? "Bekleyen rapor yok"
              : "Bu kategoride rapor bulunmuyor"}
          </div>
        </div>
      ) : (
        reports.map((report) => (
          <div key={report.id} className="admin-report-card">
            <div className="admin-report-card__header">
              <span
                className={`admin-badge admin-badge--${
                  report.status === "open"
                    ? "danger"
                    : report.status === "reviewing"
                    ? "gold"
                    : "muted"
                }`}
                style={{ flexShrink: 0 }}
              >
                {targetTypeLabel[report.target_type] ?? report.target_type}
              </span>
              <div className="admin-report-card__meta">
                <div className="admin-report-card__reason">
                  {reasonLabels[report.reason] ?? report.reason}
                </div>
                <div className="admin-report-card__target">
                  Hedef ID: <code style={{ fontSize: 11, opacity: 0.7 }}>{report.target_id}</code>
                  {report.reporter && (
                    <> · Raporlayan: <strong>@{report.reporter.username}</strong></>
                  )}
                  {" · "}{timeAgo(report.created_at)}
                </div>
              </div>
            </div>

            {report.details && (
              <div className="admin-report-card__detail">
                &ldquo;{report.details}&rdquo;
              </div>
            )}

            <div className="admin-report-card__footer">
              {activeTab === "open" && (
                <>
                  <button
                    className="admin-btn admin-btn--ghost admin-btn--sm"
                    onClick={() => handleAction(report.id, "reviewing")}
                  >
                    İncele
                  </button>
                  <button
                    className="admin-btn admin-btn--danger admin-btn--sm"
                    onClick={() => handleAction(report.id, "remove_content")}
                  >
                    İçeriği Kaldır
                  </button>
                  <button
                    className="admin-btn admin-btn--success admin-btn--sm"
                    onClick={() => handleAction(report.id, "dismiss")}
                  >
                    Reddet
                  </button>
                  <button
                    className="admin-btn admin-btn--danger admin-btn--sm"
                    onClick={() => handleAction(report.id, "ban_target")}
                  >
                    Hedefi Yasakla
                  </button>
                </>
              )}

              {activeTab === "reviewing" && (
                <>
                  <button
                    className="admin-btn admin-btn--danger admin-btn--sm"
                    onClick={() => handleAction(report.id, "remove_content")}
                  >
                    İçeriği Kaldır
                  </button>
                  <button
                    className="admin-btn admin-btn--success admin-btn--sm"
                    onClick={() => handleAction(report.id, "resolve")}
                  >
                    Çözüldü İşaretle
                  </button>
                  <button
                    className="admin-btn admin-btn--ghost admin-btn--sm"
                    onClick={() => handleAction(report.id, "dismiss")}
                  >
                    Reddet
                  </button>
                </>
              )}

              {(activeTab === "resolved" || activeTab === "dismissed") && (
                <span className="admin-badge admin-badge--muted">
                  {activeTab === "resolved" ? "Çözüldü" : "Reddedildi"}
                </span>
              )}
            </div>
          </div>
        ))
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 6,
            marginTop: 16,
          }}
        >
          <button
            className="admin-page-btn"
            disabled={page === 0}
            onClick={() => loadReports(activeTab, page - 1)}
          >
            ←
          </button>
          <span
            style={{ fontSize: 12, color: "var(--text-muted)", alignSelf: "center" }}
          >
            {page + 1} / {totalPages}
          </span>
          <button
            className="admin-page-btn"
            disabled={page >= totalPages - 1}
            onClick={() => loadReports(activeTab, page + 1)}
          >
            →
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="admin-toasts">
          <div className={`admin-toast admin-toast--${toast.ok ? "success" : "error"}`}>
            {toast.ok ? "✓" : "✗"} {toast.msg}
          </div>
        </div>
      )}
    </>
  );
}
