import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import { getAdminUsers } from "@/lib/admin/queries";
import { UsersTable } from "@/components/admin/users-table";

export const metadata: Metadata = { title: "Kullanıcılar" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

export default async function AdminUsersPage() {
  await requireAdminAccess("moderator");

  const { users, total } = await getAdminUsers(0, PAGE_SIZE);

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">Kullanıcı Yönetimi</span>
        <span
          className="admin-badge admin-badge--muted"
          style={{ fontSize: 11 }}
        >
          {total.toLocaleString("tr-TR")} toplam
        </span>
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Kullanıcılar</h1>
          <p className="admin-page__sub">
            Kullanıcı hesaplarını arayın, inceleyin ve yönetin
          </p>
        </div>

        <UsersTable
          initialUsers={users}
          initialTotal={total}
          pageSize={PAGE_SIZE}
        />
      </div>
    </div>
  );
}
