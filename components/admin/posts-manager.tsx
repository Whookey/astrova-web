"use client";

import { useState, useCallback, useTransition } from "react";
import type { AdminPost } from "@/lib/admin/types";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m}d önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}s önce`;
  return `${Math.floor(h / 24)}g önce`;
}

export function PostsManager({
  initialPosts,
  initialTotal,
  pageSize,
}: {
  initialPosts: AdminPost[];
  initialTotal: number;
  pageSize: number;
}) {
  const [posts, setPosts] = useState<AdminPost[]>(initialPosts);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(0);
  const [showDeleted, setShowDeleted] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.ceil(total / pageSize);

  const showToast = useCallback((msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadPosts = useCallback(
    (nextPage: number, deleted: boolean) => {
      startTransition(async () => {
        const params = new URLSearchParams({
          page: String(nextPage),
          showDeleted: String(deleted),
        });
        const res = await fetch(`/api/admin/posts?${params}`);
        if (res.ok) {
          const json = await res.json() as { data: { posts: AdminPost[]; total: number } };
          setPosts(json.data.posts);
          setTotal(json.data.total);
          setPage(nextPage);
        }
      });
    },
    [],
  );

  const handleToggleDelete = useCallback(
    async (post: AdminPost) => {
      const action = post.is_deleted ? "restore" : "delete";
      const res = await fetch(`/api/admin/posts/${post.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const json = await res.json() as { success: boolean; error?: { message: string } };
      if (json.success) {
        showToast(post.is_deleted ? "Gönderi geri yüklendi" : "Gönderi silindi", true);
        loadPosts(page, showDeleted);
      } else {
        showToast(json.error?.message ?? "Hata oluştu", false);
      }
    },
    [page, showDeleted, loadPosts, showToast],
  );

  return (
    <>
      {/* Toolbar */}
      <div className="admin-toolbar" style={{ marginBottom: 16 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-muted)", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={showDeleted}
            onChange={(e) => {
              setShowDeleted(e.target.checked);
              loadPosts(0, e.target.checked);
            }}
          />
          Silinmiş gönderileri göster
        </label>
      </div>

      {/* Table */}
      <div className="admin-panel">
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Kullanıcı</th>
                <th>İçerik</th>
                <th>Tür</th>
                <th style={{ textAlign: "right" }}>❤️</th>
                <th style={{ textAlign: "right" }}>💬</th>
                <th>Tarih</th>
                <th>Durum</th>
                <th style={{ textAlign: "right" }}>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {isPending
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 8 }).map((__, j) => (
                        <td key={j}>
                          <div className="admin-skeleton" style={{ height: 12, width: j === 1 ? 200 : 60 }} />
                        </td>
                      ))}
                    </tr>
                  ))
                : posts.map((post) => (
                    <tr
                      key={post.id}
                      style={{ opacity: post.is_deleted ? 0.5 : 1 }}
                    >
                      <td>
                        {post.author_username ? (
                          <a
                            href={`/u/${post.author_username}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "var(--purple-soft)", fontSize: 12 }}
                          >
                            @{post.author_username}
                          </a>
                        ) : (
                          <span style={{ fontSize: 11, color: "var(--text-soft)" }}>
                            {post.user_id.slice(0, 8)}
                          </span>
                        )}
                      </td>
                      <td style={{ maxWidth: 280 }}>
                        <span
                          style={{
                            display: "block",
                            fontSize: 12,
                            color: "var(--text-muted)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {post.body || "(görsel içerik)"}
                        </span>
                      </td>
                      <td>
                        <span className="admin-badge admin-badge--muted">{post.kind}</span>
                      </td>
                      <td style={{ textAlign: "right" }}>{post.like_count}</td>
                      <td style={{ textAlign: "right" }}>{post.comment_count}</td>
                      <td style={{ fontSize: 11, whiteSpace: "nowrap" }}>
                        {timeAgo(post.created_at)}
                      </td>
                      <td>
                        {post.is_deleted ? (
                          <span className="admin-badge admin-badge--danger">Silindi</span>
                        ) : (
                          <span className="admin-badge admin-badge--success">Aktif</span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className={`admin-btn admin-btn--sm ${
                            post.is_deleted ? "admin-btn--success" : "admin-btn--danger"
                          }`}
                          onClick={() => handleToggleDelete(post)}
                        >
                          {post.is_deleted ? "Geri Yükle" : "Sil"}
                        </button>
                      </td>
                    </tr>
                  ))}

              {!isPending && posts.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="admin-empty">
                      <div className="admin-empty__icon">📄</div>
                      <div className="admin-empty__title">Gönderi bulunamadı</div>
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
              {total.toLocaleString("tr-TR")} gönderiden{" "}
              {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} gösteriliyor
            </span>
            <div className="admin-pagination__controls">
              <button
                className="admin-page-btn"
                disabled={page === 0}
                onClick={() => loadPosts(page - 1, showDeleted)}
              >
                ←
              </button>
              <span style={{ fontSize: 12, color: "var(--text-muted)", padding: "0 8px", alignSelf: "center" }}>
                {page + 1} / {totalPages}
              </span>
              <button
                className="admin-page-btn"
                disabled={page >= totalPages - 1}
                onClick={() => loadPosts(page + 1, showDeleted)}
              >
                →
              </button>
            </div>
          </div>
        )}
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
