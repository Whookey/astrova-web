import Image from "next/image";
import type { AdminSession } from "@/lib/admin/types";
import { AdminNav } from "./admin-nav";

const roleLabel: Record<string, string> = {
  super_admin: "Süper Admin",
  admin: "Admin",
  moderator: "Moderatör",
};

export function AdminShell({
  session,
  children,
}: {
  session: AdminSession;
  children: React.ReactNode;
}) {
  const initial = (session.displayName?.[0] ?? session.username?.[0] ?? "A").toLocaleUpperCase("tr-TR");

  return (
    <>
      <aside className="admin-sidebar" id="admin-sidebar">
        <a href="/admin" className="admin-sidebar__brand">
          <div className="admin-sidebar__brand-icon">🛡</div>
          <div className="admin-sidebar__brand-text">
            <span className="admin-sidebar__brand-title">Astrova</span>
            <span className="admin-sidebar__brand-sub">Admin Panel</span>
          </div>
        </a>

        <AdminNav role={session.role} />

        <div className="admin-sidebar__footer">
          <div className="admin-sidebar__user">
            {session.avatarUrl ? (
              <Image
                src={session.avatarUrl}
                alt={session.username}
                width={28}
                height={28}
                className="admin-sidebar__user-avatar"
                style={{ objectFit: "cover" }}
              />
            ) : (
              <div className="admin-sidebar__user-avatar">{initial}</div>
            )}
            <div className="admin-sidebar__user-info">
              <div className="admin-sidebar__user-name">
                {session.displayName || session.username}
              </div>
              <div
                className={`admin-sidebar__user-role role-${session.role}`}
              >
                {roleLabel[session.role] ?? session.role}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="admin-main">{children}</div>
    </>
  );
}
