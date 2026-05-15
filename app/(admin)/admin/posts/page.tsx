import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import { getAdminPosts } from "@/lib/admin/queries";
import { PostsManager } from "@/components/admin/posts-manager";

export const metadata: Metadata = { title: "Gönderiler" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

export default async function AdminPostsPage() {
  await requireAdminAccess("moderator");

  const { posts, total } = await getAdminPosts(0, PAGE_SIZE, false);

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">İçerik Yönetimi</span>
        <span className="admin-badge admin-badge--muted" style={{ fontSize: 11 }}>
          {total.toLocaleString("tr-TR")} gönderi
        </span>
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Gönderiler</h1>
          <p className="admin-page__sub">
            Platform genelindeki tüm gönderileri görüntüleyin ve yönetin
          </p>
        </div>

        <PostsManager initialPosts={posts} initialTotal={total} pageSize={PAGE_SIZE} />
      </div>
    </div>
  );
}
