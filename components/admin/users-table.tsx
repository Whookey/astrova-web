"use client";

import { useState, useCallback, useTransition } from "react";
import type { AdminUserRow } from "@/lib/admin/types";

type ActionType =
  | "ban"
  | "unban"
  | "verify"
  | "unverify"
  | "warn"
  | "delete_account";

type ModalState = {
  action: ActionType;
  user: AdminUserRow;
  reason: string;
} | null;

function timeAgo(iso: string | null) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m}d önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}s önce`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}g önce`;
  return new Date(iso).toLocaleDateString("tr-TR");
}

const zodiacEmoji: Record<string, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋",
  leo: "♌", virgo: "♍", libra: "♎", scorpio: "♏",
  sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
};

export function UsersTable({
  initialUsers,
  initialTotal,
  pageSize,
}: {
  initialUsers: AdminUserRow[];
  initialTotal: number;
  pageSize: number;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "banned" | "verified">("all");
  const [modal, setModal] = useState<ModalState>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.ceil(total / pageSize);

  const showToast = useCallback((msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadUsers = useCallback(
    (nextPage: number, q: string, f: typeof filter) => {
      startTransition(async () => {
        const params = new URLSearchParams({
          page: String(nextPage),
          q,
          filter: f,
        });
        const res = await fetch(`/api/admin/users?${params}`);
        if (res.ok) {
          const json = await res.json() as { data: { users: AdminUserRow[]; total: number } };
          setUsers(json.data.users);
          setTotal(json.data.total);
          setPage(nextPage);
        }
      });
    },
    [],
  );

  const handleSearch = useCallback(
    (q: string) => {
      setSearch(q);
      loadUsers(0, q, filter);
    },
    [filter, loadUsers],
  );

  const handleFilter = useCallback(
    (f: typeof filter) => {
      setFilter(f);
      loadUsers(0, search, f);
    },
    [search, loadUsers],
  );

  const handlePage = useCallback(
    (p: number) => {
      loadUsers(p, search, filter);
    },
    [search, filter, loadUsers],
  );

  const handleAction = useCallback(
    async (action: ActionType, user: AdminUserRow, reason: string) => {
      const res = await fetch(`/api/admin/users/${user.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });

      const json = await res.json() as { success: boolean; error?: { message: string } };
      if (json.success) {
        showToast(`${user.username} — işlem başarılı`, true);
        loadUsers(page, search, filter);
      } else {
        showToast(json.error?.message ?? "Hata oluştu", false);
      }
      setModal(null);
    },
    [page, search, filter, loadUsers, showToast],
  );

  const actionLabel: Record<ActionType, string> = {
    ban: "Yasakla",
    unban: "Yasağı Kaldır",
    verify: "Doğrula",
    unverify: "Doğrulamayı Kaldır",
    warn: "Uyar",
    delete_account: "Hesabı Sil",
  };

  return (
    <>
      {/* Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-toolbar__search">
          <span className="admin-toolbar__search-icon">🔍</span>
          <input
            className="admin-input"
            placeholder="Kullanıcı ara…"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ paddingLeft: 32 }}
          />
        </div>

        <select
          className="admin-select"
          value={filter}
          onChange={(e) => handleFilter(e.target.value as typeof filter)}
        >
          <option value="all">Tüm kullanıcılar</option>
          <option value="banned">Yasaklılar</option>
          <option value="verified">Doğrulanmışlar</option>
        </select>
      </div>

      {/* Table */}
      <div className="admin-panel">
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Kullanıcı</th>
                <th>Burç</th>
                <th>XP</th>
                <th>Takipçi</th>
                <th>Durum</th>
                <th>Katıldı</th>
                <th>Son Aktif</th>
                <th style={{ textAlign: "right" }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {isPending
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 8 }).map((__, j) => (
                        <td key={j}>
                          <div
                            className="admin-skeleton"
                            style={{ height: 12, width: j === 0 ? 140 : 60 }}
                          />
                        </td>
                      ))}
                    </tr>
                  ))
                : users.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="admin-user-cell">
                          <div className="admin-user-cell__avatar">
                            {(user.display_name?.[0] ?? user.username?.[0] ?? "?").toLocaleUpperCase("tr-TR")}
                          </div>
                          <div>
                            <div className="admin-user-cell__name">{user.display_name}</div>
                            <div className="admin-user-cell__username">@{user.username}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {zodiacEmoji[user.zodiac_sign] ?? ""} {user.zodiac_sign}
                      </td>
                      <td>
                        <strong>{user.xp_total.toLocaleString("tr-TR")}</strong>
                      </td>
                      <td>{user.follower_count.toLocaleString("tr-TR")}</td>
                      <td>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {user.is_banned ? (
                            <span className="admin-badge admin-badge--danger">Yasaklı</span>
                          ) : (
                            <span className="admin-badge admin-badge--success">Aktif</span>
                          )}
                          {user.is_verified && (
                            <span className="admin-badge admin-badge--gold">✓ Doğrulı</span>
                          )}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {new Date(user.created_at).toLocaleDateString("tr-TR")}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {timeAgo(user.last_seen_at)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ position: "relative", display: "inline-block" }}>
                          <button
                            className="admin-btn admin-btn--ghost admin-btn--sm"
                            onClick={() =>
                              setOpenMenuId(openMenuId === user.id ? null : user.id)
                            }
                          >
                            ⋯
                          </button>

                          {openMenuId === user.id && (
                            <>
                              <div
                                style={{
                                  position: "fixed",
                                  inset: 0,
                                  zIndex: 90,
                                }}
                                onClick={() => setOpenMenuId(null)}
                              />
                              <div
                                className="admin-dropdown"
                                style={{ zIndex: 100 }}
                                onClick={() => setOpenMenuId(null)}
                              >
                                <a
                                  href={`/u/${user.username}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="admin-dropdown__item"
                                >
                                  👤 Profili Görüntüle
                                </a>
                                <hr className="admin-dropdown__separator" />
                                {user.is_banned ? (
                                  <button
                                    className="admin-dropdown__item admin-dropdown__item--success"
                                    onClick={() =>
                                      setModal({ action: "unban", user, reason: "" })
                                    }
                                  >
                                    ✅ Yasağı Kaldır
                                  </button>
                                ) : (
                                  <button
                                    className="admin-dropdown__item admin-dropdown__item--danger"
                                    onClick={() =>
                                      setModal({ action: "ban", user, reason: "" })
                                    }
                                  >
                                    🚫 Yasakla
                                  </button>
                                )}
                                {user.is_verified ? (
                                  <button
                                    className="admin-dropdown__item"
                                    onClick={() =>
                                      setModal({ action: "unverify", user, reason: "" })
                                    }
                                  >
                                    ✗ Doğrulamayı Kaldır
                                  </button>
                                ) : (
                                  <button
                                    className="admin-dropdown__item"
                                    onClick={() =>
                                      setModal({ action: "verify", user, reason: "" })
                                    }
                                  >
                                    ✓ Doğrula
                                  </button>
                                )}
                                <button
                                  className="admin-dropdown__item"
                                  onClick={() =>
                                    setModal({ action: "warn", user, reason: "" })
                                  }
                                >
                                  ⚠️ Uyarı Ver
                                </button>
                                <hr className="admin-dropdown__separator" />
                                <button
                                  className="admin-dropdown__item admin-dropdown__item--danger"
                                  onClick={() =>
                                    setModal({ action: "delete_account", user, reason: "" })
                                  }
                                >
                                  🗑 Hesabı Sil
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

              {!isPending && users.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="admin-empty">
                      <div className="admin-empty__icon">👥</div>
                      <div className="admin-empty__title">Kullanıcı bulunamadı</div>
                      <div className="admin-empty__sub">Farklı arama terimleri deneyin</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="admin-pagination">
            <span className="admin-pagination__info">
              {total.toLocaleString("tr-TR")} kullanıcıdan{" "}
              {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} gösteriliyor
            </span>
            <div className="admin-pagination__controls">
              <button
                className="admin-page-btn"
                disabled={page === 0}
                onClick={() => handlePage(page - 1)}
              >
                ←
              </button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p =
                  totalPages <= 5
                    ? i
                    : page < 3
                    ? i
                    : page > totalPages - 4
                    ? totalPages - 5 + i
                    : page - 2 + i;
                return (
                  <button
                    key={p}
                    className={`admin-page-btn${p === page ? " admin-page-btn--active" : ""}`}
                    onClick={() => handlePage(p)}
                  >
                    {p + 1}
                  </button>
                );
              })}
              <button
                className="admin-page-btn"
                disabled={page >= totalPages - 1}
                onClick={() => handlePage(page + 1)}
              >
                →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Action Modal */}
      {modal && (
        <div className="admin-modal-overlay" onClick={() => setModal(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__title">
              {actionLabel[modal.action]} — @{modal.user.username}
            </div>
            <div className="admin-modal__body">
              {modal.action === "delete_account" && (
                <p style={{ color: "var(--danger)", marginBottom: 8 }}>
                  ⚠️ Bu işlem geri alınamaz. Kullanıcının tüm verileri silinecek.
                </p>
              )}
              {modal.action === "ban" && modal.user.ban_reason && (
                <p>Mevcut yasak nedeni: {modal.user.ban_reason}</p>
              )}
            </div>

            {["ban", "warn", "delete_account"].includes(modal.action) && (
              <div className="admin-modal__field">
                <label className="admin-modal__label">Neden</label>
                <input
                  className="admin-input"
                  placeholder="Neden girin…"
                  value={modal.reason}
                  onChange={(e) =>
                    setModal((prev) => prev ? { ...prev, reason: e.target.value } : prev)
                  }
                />
              </div>
            )}

            <div className="admin-modal__actions">
              <button
                className="admin-btn admin-btn--ghost"
                onClick={() => setModal(null)}
              >
                İptal
              </button>
              <button
                className={`admin-btn admin-btn--${
                  modal.action === "delete_account" || modal.action === "ban"
                    ? "danger"
                    : modal.action === "unban"
                    ? "success"
                    : "primary"
                }`}
                onClick={() =>
                  handleAction(modal.action, modal.user, modal.reason)
                }
              >
                {actionLabel[modal.action]}
              </button>
            </div>
          </div>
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

      {/* Dropdown overlay styles */}
      <style>{`
        .admin-dropdown { position: absolute; right: 0; top: calc(100% + 4px);
          background: var(--bg-elevated); border: 1px solid var(--line);
          border-radius: 12px; box-shadow: var(--shadow); z-index: 100;
          min-width: 172px; overflow: hidden; }
        .admin-dropdown__item { display: flex; align-items: center; gap: 8px;
          padding: 8px 14px; font-size: 13px; color: var(--text-muted);
          cursor: pointer; border: none; background: none; width: 100%;
          text-align: left; transition: background 0.1s, color 0.1s; text-decoration: none; }
        .admin-dropdown__item:hover { background: rgba(255,255,255,0.04); color: var(--text); }
        .admin-dropdown__item--danger:hover { background: rgba(255,143,146,0.1); color: var(--danger); }
        .admin-dropdown__item--success:hover { background: rgba(139,226,181,0.1); color: var(--success); }
        .admin-dropdown__separator { border: none; border-top: 1px solid var(--line); margin: 4px 0; }
      `}</style>
    </>
  );
}
