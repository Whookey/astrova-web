import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import { getAdminReports } from "@/lib/admin/queries";
import { ReportsQueue } from "@/components/admin/reports-queue";

export const metadata: Metadata = { title: "Raporlar" };
export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdminAccess("moderator");

  const { reports, total } = await getAdminReports(0, 20, "open");

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">İçerik Moderasyonu</span>
        {total > 0 && (
          <span className="admin-badge admin-badge--danger" style={{ fontSize: 11 }}>
            {total} açık rapor
          </span>
        )}
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Raporlar</h1>
          <p className="admin-page__sub">
            Kullanıcı raporlarını inceleyin ve içerik moderasyonu uygulayın
          </p>
        </div>

        <ReportsQueue initialReports={reports} initialTotal={total} />
      </div>
    </div>
  );
}
