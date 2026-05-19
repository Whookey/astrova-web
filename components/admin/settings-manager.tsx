"use client";

import { useState, useCallback } from "react";
import type { AdminRoleRow, AdminRole } from "@/lib/admin/types";

const roleLabel: Record<AdminRole, string> = {
  super_admin: "Süper Admin",
  admin: "Admin",
  moderator: "Moderatör",
};

const roleBadgeClass: Record<AdminRole, string> = {
  super_admin: "admin-badge--gold",
  admin: "admin-badge--purple",
  moderator: "admin-badge--success",
};

export function SettingsManager({
  admins,
  currentUserId,
  currentRole,
}: {
  admins: AdminRoleRow[];
  currentUserId: string;
  currentRole: AdminRole;
}) {
  const [adminList, setAdminList] = useState<AdminRoleRow[]>(admins);
  const [addUsername, setAddUsername] = useState("");
  const [addRole, setAddRole] = useState<AdminRole>("moderator");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const showToast = useCallback((msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleAdd = useCallback(async () => {
    if (!addUsername.trim()) return;
    setIsAdding(true);

    const res = await fetch("/api/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: addUsername.trim(), role: addRole }),
    });

    const json = await res.json() as { success: boolean; data?: AdminRoleRow; error?: { message: string } };
    if (json.success && json.data) {
      setAdminList((prev) => [json.data!, ...prev]);
      setAddUsername("");
      showToast(`@${addUsername} admin olarak eklendi`, true);
    } else {
      showToast(json.error?.message ?? "Hata oluştu", false);
    }
    setIsAdding(false);
  }, [addUsername, addRole, showToast]);

  const handleRemove = useCallback(
    async (userId: string, username: string) => {
      if (userId === currentUserId) {
        showToast("Kendi erişiminizi kaldıramazsınız", false);
        return;
      }

      const res = await fetch(`/api/admin/roles/${userId}`, { method: "DELETE" });
      const json = await res.json() as { success: boolean; error?: { message: string } };
      if (json.success) {
        setAdminList((prev) => prev.filter((a) => a.user_id !== userId));
        showToast(`@${username} admin listesinden kaldırıldı`, true);
      } else {
        showToast(json.error?.message ?? "Hata oluştu", false);
      }
    },
    [currentUserId, showToast],
  );

  const handleChangeRole = useCallback(
    async (userId: string, username: string, newRole: AdminRole) => {
      const res = await fetch(`/api/admin/roles/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });

      const json = await res.json() as { success: boolean; error?: { message: string } };
      if (json.success) {
        setAdminList((prev) =>
          prev.map((a) => (a.user_id === userId ? { ...a, role: newRole } : a)),
        );
        showToast(`@${username} rolü güncellendi`, true);
      } else {
        showToast(json.error?.message ?? "Hata oluştu", false);
      }
    },
    [showToast],
  );

  return (
    <>
      {/* Add admin */}
      <div className="admin-panel" style={{ marginBottom: 20 }}>
        <div className="admin-panel__header">
          <span className="admin-panel__title">➕ Admin Ekle</span>
        </div>
        <div className="admin-panel__body">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input
              className="admin-input"
              placeholder="Kullanıcı adı (ör. emirhan)"
              value={addUsername}
              onChange={(e) => setAddUsername(e.target.value)}
              style={{ flex: 1, minWidth: 200 }}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
            <select
              className="admin-select"
              value={addRole}
              onChange={(e) => setAddRole(e.target.value as AdminRole)}
            >
              <option value="moderator">Moderatör</option>
              <option value="admin">Admin</option>
              {currentRole === "super_admin" && (
                <option value="super_admin">Süper Admin</option>
              )}
            </select>
            <button
              className="admin-btn admin-btn--primary"
              onClick={handleAdd}
              disabled={isAdding || !addUsername.trim()}
            >
              {isAdding ? "Ekleniyor…" : "Ekle"}
            </button>
          </div>
        </div>
      </div>

      {/* Admins list */}
      <div className="admin-panel">
        <div className="admin-panel__header">
          <span className="admin-panel__title">🛡 Admin Ekibi ({adminList.length})</span>
        </div>
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Kullanıcı</th>
                <th>Rol</th>
                <th>Eklenme</th>
                <th style={{ textAlign: "right" }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {adminList.map((admin) => (
                <tr key={admin.user_id}>
                  <td>
                    <div className="admin-user-cell">
                      <div className="admin-user-cell__avatar">
                        {(admin.display_name?.[0] ?? admin.username?.[0] ?? "?").toLocaleUpperCase("tr-TR")}
                      </div>
                      <div>
                        <div className="admin-user-cell__name">
                          {admin.display_name || admin.username || admin.user_id.slice(0, 8)}
                          {admin.user_id === currentUserId && (
                            <span className="admin-badge admin-badge--muted" style={{ marginLeft: 6, fontSize: 9 }}>
                              sen
                            </span>
                          )}
                        </div>
                        <div className="admin-user-cell__username">
                          {admin.username ? `@${admin.username}` : admin.user_id.slice(0, 16) + "…"}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {admin.user_id !== currentUserId && currentRole === "super_admin" ? (
                      <select
                        className="admin-select"
                        value={admin.role}
                        onChange={(e) =>
                          handleChangeRole(
                            admin.user_id,
                            admin.username ?? admin.user_id,
                            e.target.value as AdminRole,
                          )
                        }
                        style={{ fontSize: 12, padding: "4px 8px" }}
                      >
                        <option value="moderator">Moderatör</option>
                        <option value="admin">Admin</option>
                        <option value="super_admin">Süper Admin</option>
                      </select>
                    ) : (
                      <span className={`admin-badge ${roleBadgeClass[admin.role]}`}>
                        {roleLabel[admin.role]}
                      </span>
                    )}
                  </td>
                  <td style={{ fontSize: 12, color: "var(--text-soft)" }}>
                    {new Date(admin.created_at).toLocaleDateString("tr-TR")}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {admin.user_id !== currentUserId && (
                      <button
                        className="admin-btn admin-btn--danger admin-btn--sm"
                        onClick={() =>
                          handleRemove(admin.user_id, admin.username ?? admin.user_id)
                        }
                      >
                        Kaldır
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {adminList.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <div className="admin-empty">
                      <div className="admin-empty__sub">Admin bulunamadı</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
