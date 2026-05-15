import type { Metadata } from "next";
import "./admin.css";
import { requireAdminAccess } from "@/lib/admin/guards";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: { template: "%s — Astrova Admin", default: "Admin Panel" },
};

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireAdminAccess("moderator");

  return (
    <div className="admin-root">
      <AdminShell session={session}>{children}</AdminShell>
    </div>
  );
}
