"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { AstroComment } from "@/lib/domain/astrova";
import { startNavigationFeedback } from "@/lib/navigation-feedback";
import { useToast } from "@/components/ui/toast-provider";

type PostActionsProps = {
  postId: string;
  initialLikeCount: number;
  initialCommentCount: number;
  initialLikedByViewer: boolean;
  initialSavedByViewer?: boolean;
  isAuthenticated: boolean;
};

export function PostActions({
  postId,
  initialLikeCount,
  initialCommentCount,
  initialLikedByViewer,
  initialSavedByViewer = false,
  isAuthenticated,
}: Readonly<PostActionsProps>) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const [likedByViewer, setLikedByViewer] = useState(initialLikedByViewer);
  const [savedByViewer, setSavedByViewer] = useState(initialSavedByViewer);
  const [saveBusy, setSaveBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusyId, setShareBusyId] = useState<string | null>(null);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipients, setRecipients] = useState<
    Array<{ id: string; username: string; display_name: string; avatar_url: string | null }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<AstroComment[]>([]);

  const handleLikeToggle = useCallback(async () => {
    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push(`/giris?next=${encodeURIComponent(`/p/${postId}`)}`);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/posts/${postId}/like`, {
        method: likedByViewer ? "DELETE" : "POST",
      });

      const payload = (await response.json()) as {
        error?: string;
        likeCount?: number;
        likedByViewer?: boolean;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Beğeni güncellenemedi.");
      }

      setLikeCount(Number(payload.likeCount ?? likeCount));
      setLikedByViewer(Boolean(payload.likedByViewer));
    } catch (submitError) {
      pushToast({ type: "error", message: "Beğeni güncellenemedi." });
      setError(submitError instanceof Error ? submitError.message : "Beğeni güncellenemedi.");
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated, router, postId, likedByViewer, likeCount, pushToast]);

  const handleSaveToggle = useCallback(async () => {
    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push(`/giris?next=${encodeURIComponent(`/p/${postId}`)}`);
      return;
    }
    setSaveBusy(true);
    const next = !savedByViewer;
    setSavedByViewer(next);
    try {
      const response = await fetch(`/api/posts/${postId}/save`, {
        method: next ? "POST" : "DELETE",
      });
      if (!response.ok) {
        setSavedByViewer(!next);
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        pushToast({ type: "error", message: payload.error ?? "Kaydedilemedi." });
      }
    } catch {
      setSavedByViewer(!next);
      pushToast({ type: "error", message: "Kaydedilemedi." });
    } finally {
      setSaveBusy(false);
    }
  }, [isAuthenticated, router, postId, savedByViewer, pushToast]);

  useEffect(() => {
    function onLikeIntent(event: Event) {
      const custom = event as CustomEvent<{ postId?: string }>;
      if (custom.detail?.postId !== postId) return;
      if (likedByViewer || busy) return;
      void handleLikeToggle();
    }
    window.addEventListener("post:like-intent", onLikeIntent);
    return () => {
      window.removeEventListener("post:like-intent", onLikeIntent);
    };
  }, [busy, handleLikeToggle, likedByViewer, postId]);

  async function handleOpenComments() {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (!nextOpen || comments.length > 0) {
      return;
    }

    setError(null);
    try {
      const response = await fetch(`/api/posts/${postId}/comments?offset=0`, { cache: "no-store" });
      const payload = (await response.json()) as { error?: string; comments?: AstroComment[] };
      if (!response.ok) {
        throw new Error(payload.error ?? "Yorumlar yüklenemedi.");
      }
      const nextComments = payload.comments ?? [];
      setComments(nextComments);
      setCommentCount(nextComments.length);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Yorumlar yüklenemedi.");
    }
  }

  async function loadRecipients(search = "") {
    const response = await fetch(`/api/messages/recipients?q=${encodeURIComponent(search)}`, {
      cache: "no-store",
    });
    const payload = (await response.json()) as {
      users?: Array<{ id: string; username: string; display_name: string; avatar_url: string | null }>;
      error?: string;
    };
    if (!response.ok) throw new Error(payload.error ?? "Kişiler yüklenemedi.");
    setRecipients(payload.users ?? []);
  }

  async function openSharePanel() {
    setShareOpen((prev) => !prev);
    if (!shareOpen && recipients.length === 0) {
      try {
        await loadRecipients("");
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Kişiler yüklenemedi.");
      }
    }
  }

  async function sendPostToFriend(targetUserId: string) {
    setShareBusyId(targetUserId);
    setError(null);
    try {
      const response = await fetch("/api/messages/share-post", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ postId, targetUserId }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Paylaşım gönderilemedi.");
      setShareOpen(false);
    } catch (shareError) {
      setError(shareError instanceof Error ? shareError.message : "Paylaşım gönderilemedi.");
    } finally {
      setShareBusyId(null);
    }
  }

  return (
    <div className="post-actions-stack">
      <div className="inline-actions">
        <button
          className={`icon-action-button ${likedByViewer ? "is-active" : ""}`}
          type="button"
          onClick={handleLikeToggle}
          disabled={busy}
          aria-label={likedByViewer ? "Beğeniyi kaldır" : "Beğen"}
        >
          <span className="icon-action-button__icon" aria-hidden="true">
            {likedByViewer ? "♥" : "♡"}
          </span>
          <span className="icon-action-button__count">{likeCount}</span>
        </button>
        <button className="icon-action-button" type="button" onClick={handleOpenComments} aria-label="Yorumlar">
          <span className="icon-action-button__icon" aria-hidden="true">
            💬
          </span>
          <span className="icon-action-button__count">{commentCount}</span>
        </button>
        <button className="icon-action-button" type="button" onClick={openSharePanel} aria-label="Gönder">
          <span className="icon-action-button__icon" aria-hidden="true">
            ↗
          </span>
        </button>
        <button
          className={`icon-action-button ${savedByViewer ? "is-active" : ""}`}
          type="button"
          onClick={handleSaveToggle}
          disabled={saveBusy}
          aria-label={savedByViewer ? "Kaydı kaldır" : "Kaydet"}
        >
          <span className="icon-action-button__icon" aria-hidden="true">
            {savedByViewer ? "🔖" : "🔖"}
          </span>
        </button>
      </div>

      {shareOpen ? (
        <div className="card page-stack">
          <strong>Arkadaşına gönder</strong>
          <div className="field">
            <input
              value={recipientSearch}
              onChange={async (event) => {
                const value = event.target.value;
                setRecipientSearch(value);
                await loadRecipients(value);
              }}
              placeholder="Arkadaş ara"
            />
          </div>
          {recipients.length === 0 ? (
            <p className="tiny-copy">Gönderilecek arkadaş bulunamadı.</p>
          ) : (
            <div className="sidebar-list">
              {recipients.map((user) => (
                <div key={user.id} className="sidebar-row">
                  <Link href={`/u/${user.username}`} className="avatar" aria-label="Profili aç">
                    {user.display_name.slice(0, 1)}
                  </Link>
                  <div className="sidebar-row__copy">
                    <Link href={`/u/${user.username}`}>
                      <strong className="author-name">{user.display_name}</strong>
                    </Link>
                    <Link className="author-handle" href={`/u/${user.username}`}>
                      @{user.username}
                    </Link>
                  </div>
                  <button
                    className="button--ghost"
                    type="button"
                    disabled={shareBusyId === user.id}
                    onClick={() => sendPostToFriend(user.id)}
                  >
                    {shareBusyId === user.id ? "Gönderiliyor..." : "Gönder"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {commentsOpen ? (
        <div className="card page-stack">
          <strong>Yorumlar</strong>
          {comments.length === 0 ? (
            <p className="tiny-copy">Henüz yorum yok.</p>
          ) : (
            <div className="comment-list">
              {comments.map((comment) => (
                <div key={comment.id} className="comment-card comment-card--rich">
                  <Link className="author-handle" href={`/u/${comment.author?.username ?? "unknown"}`}>
                    @{comment.author?.username ?? "unknown"}
                  </Link>
                  <p className="comment-body">{comment.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {error ? <p className="message--error">{error}</p> : null}
      {!isAuthenticated ? <p className="tiny-copy">Beğenmek ve yorum yapmak için giriş yap.</p> : null}
    </div>
  );
}
