"use client";

import { useState } from "react";
import type { SocialPost, SocialStatus } from "@/lib/social/types";

const platformLabel: Record<string, string> = {
  x: "X / Twitter",
  instagram: "Instagram",
  reddit: "Reddit",
  telegram: "Telegram",
  webhook: "Webhook",
};

const statusLabel: Record<SocialStatus, string> = {
  draft: "Taslak",
  approved: "Onaylandı",
  publishing: "Yayınlanıyor",
  published: "Yayınlandı",
  failed: "Hata",
  skipped: "Atlandı",
};

function formatWhen(value: string) {
  if (!value) return "-";
  return new Date(value).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SocialManager({ initialPosts }: Readonly<{ initialPosts: SocialPost[] }>) {
  const [posts, setPosts] = useState(initialPosts);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    const response = await fetch("/api/admin/social", { cache: "no-store" });
    const payload = (await response.json().catch(() => null)) as {
      data?: { posts?: SocialPost[] };
    } | null;
    if (payload?.data?.posts) setPosts(payload.data.posts);
  }

  async function call(body: Record<string, unknown>, id?: string) {
    setBusyId(id ?? "global");
    setNotice(null);
    try {
      const response = await fetch("/api/admin/social", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        data?: Record<string, unknown>;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.success) {
        setNotice(payload?.error?.message ?? "İşlem başarısız.");
        return null;
      }

      await refresh();
      return payload.data ?? {};
    } finally {
      setBusyId(null);
    }
  }

  const pending = posts.filter((post) => post.status === "draft").length;

  return (
    <div className="admin-stack">
      <div className="admin-toolbar">
        <button
          className="admin-btn"
          type="button"
          disabled={busyId !== null}
          onClick={async () => {
            const result = await call({ action: "plan" });
            if (result) {
              setNotice(`Bugün için ${result.inserted ?? 0} yeni gönderi planlandı.`);
            }
          }}
        >
          Bugünü planla
        </button>
        <button
          className="admin-btn"
          type="button"
          disabled={busyId !== null}
          onClick={async () => {
            const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
            const result = await call({ action: "plan", date: tomorrow });
            if (result) {
              setNotice(`Yarın için ${result.inserted ?? 0} yeni gönderi planlandı.`);
            }
          }}
        >
          Yarını planla
        </button>
        <span className="admin-muted">{pending} taslak onay bekliyor</span>
      </div>

      {notice ? <p className="admin-notice">{notice}</p> : null}

      {posts.length === 0 ? (
        <p className="admin-muted">
          Henüz gönderi yok. &quot;Bugünü planla&quot; ile başlayabilirsin (en az bir platformun
          kimlik bilgileri tanımlı olmalı).
        </p>
      ) : null}

      <div className="admin-stack">
        {posts.map((post) => (
          <article key={post.id} className="admin-card">
            <header className="admin-card__head">
              <div>
                <strong>{platformLabel[post.platform] ?? post.platform}</strong>
                <span className="admin-muted"> · {post.kind}</span>
                {post.zodiacSign ? (
                  <span className="admin-muted"> · {post.zodiacSign}</span>
                ) : null}
              </div>
              <div className="admin-card__meta">
                <span className={`admin-pill admin-pill--${post.status}`}>
                  {statusLabel[post.status]}
                </span>
                <span className="admin-muted">{formatWhen(post.scheduledAt)}</span>
              </div>
            </header>

            {post.title ? <p className="admin-card__title">{post.title}</p> : null}

            {editingId === post.id ? (
              <textarea
                className="admin-textarea"
                rows={8}
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
              />
            ) : (
              <pre className="admin-card__body">{post.body}</pre>
            )}

            {post.lastError ? (
              <p className="admin-error">Hata: {post.lastError}</p>
            ) : null}

            <footer className="admin-card__actions">
              {editingId === post.id ? (
                <>
                  <button
                    className="admin-btn admin-btn--success"
                    type="button"
                    disabled={busyId === post.id}
                    onClick={async () => {
                      await call({ action: "edit", id: post.id, text: draftText }, post.id);
                      setEditingId(null);
                    }}
                  >
                    Kaydet
                  </button>
                  <button
                    className="admin-btn"
                    type="button"
                    onClick={() => setEditingId(null)}
                  >
                    Vazgeç
                  </button>
                </>
              ) : (
                <>
                  {post.status === "draft" || post.status === "failed" ? (
                    <button
                      className="admin-btn admin-btn--success"
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() =>
                        call({ action: "set-status", id: post.id, status: "approved" }, post.id)
                      }
                    >
                      Onayla
                    </button>
                  ) : null}

                  {post.status === "draft" || post.status === "approved" ? (
                    <button
                      className="admin-btn admin-btn--danger"
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() =>
                        call({ action: "set-status", id: post.id, status: "skipped" }, post.id)
                      }
                    >
                      Atla
                    </button>
                  ) : null}

                  {post.status !== "published" ? (
                    <button
                      className="admin-btn"
                      type="button"
                      onClick={() => {
                        setEditingId(post.id);
                        setDraftText(post.body);
                      }}
                    >
                      Düzenle
                    </button>
                  ) : null}

                  {post.externalUrl ? (
                    <a
                      className="admin-btn"
                      href={post.externalUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      Gönderiyi aç
                    </a>
                  ) : null}
                </>
              )}
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}
