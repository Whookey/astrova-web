"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminRole } from "@/lib/admin/types";

type NavItem = {
  href: string;
  icon: string;
  label: string;
  minRole?: AdminRole;
  badgeKey?: string;
};

const navItems: NavItem[] = [
  { href: "/admin", icon: "▦", label: "Dashboard" },
  { href: "/admin/users", icon: "👥", label: "Kullanıcılar" },
  { href: "/admin/reports", icon: "🚨", label: "Raporlar" },
  { href: "/admin/analytics", icon: "📈", label: "Analitik" },
  { href: "/admin/rooms", icon: "🏠", label: "Odalar" },
  { href: "/admin/posts", icon: "📄", label: "Gönderiler" },
  { href: "/admin/siparisler", icon: "🧾", label: "Rapor Siparişleri", minRole: "admin" },
  { href: "/admin/social", icon: "📣", label: "Sosyal Dağıtım", minRole: "admin" },
  { href: "/admin/audit", icon: "📋", label: "Denetim Günlüğü", minRole: "admin" },
  { href: "/admin/settings", icon: "⚙️", label: "Ayarlar", minRole: "super_admin" },
];

const roleHierarchy: Record<AdminRole, number> = {
  moderator: 1,
  admin: 2,
  super_admin: 3,
};

export function AdminNav({ role }: { role: AdminRole }) {
  const pathname = usePathname();

  const visible = navItems.filter((item) => {
    if (!item.minRole) return true;
    return roleHierarchy[role] >= roleHierarchy[item.minRole];
  });

  return (
    <nav className="admin-sidebar__nav" aria-label="Admin navigasyonu">
      <div className="admin-sidebar__section">Yönetim</div>

      {visible.map((item) => {
        const isActive =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`admin-nav-link${isActive ? " admin-nav-link--active" : ""}`}
          >
            <span className="admin-nav-link__icon">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
