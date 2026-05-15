import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import { getAdminRoles } from "@/lib/admin/queries";
import { SettingsManager } from "@/components/admin/settings-manager";

export const metadata: Metadata = { title: "Ayarlar" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await requireAdminAccess("super_admin");
  const admins = await getAdminRoles();

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">Admin Ayarları</span>
        <span className="admin-badge admin-badge--gold" style={{ fontSize: 11 }}>
          Süper Admin
        </span>
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Ayarlar</h1>
          <p className="admin-page__sub">
            Admin ekibini yönetin, rol atayın ve erişim yetkilerini düzenleyin
          </p>
        </div>

        <div
          style={{
            padding: "14px 20px",
            background: "rgba(241, 201, 110, 0.07)",
            border: "1px solid rgba(241, 201, 110, 0.2)",
            borderRadius: "var(--radius-md)",
            marginBottom: 24,
            fontSize: 13,
            color: "var(--gold-soft)",
          }}
        >
          ⚠️ Bu sayfa yalnızca Süper Admin yetkisine sahip hesaplara açıktır. Admin eklenip kaldırılması denetim günlüğüne kaydedilir.
        </div>

        <SettingsManager
          admins={admins}
          currentUserId={session.userId}
          currentRole={session.role}
        />
      </div>
    </div>
  );
}
