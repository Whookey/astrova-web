"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Heart,
  MessageCircle,
  Share2,
  Star,
} from "lucide-react";
import type { AstroComment } from "@/lib/domain/astrova";
import { startNavigationFeedback } from "@/lib/navigation-feedback";
import { useToast } from "@/components/ui/toast-provider";

type Recipient = { id: string; username: string; display_name: string; avatar_url: string | null };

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
  const [likeAnimating, setLikeAnimating] = useState(false);
  // Ref-based guard to prevent double-like race conditions without blocking
  // the optimistic UI update (busy state would disable the button immediately,
  // but a ref lets the click handler bail early while leaving the button
  // visually enabled so the animation still plays).
  const likePendingRef = useRef(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusyId, setShareBusyId] = useState<string | null>(null);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [shareLoading, setShareLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<AstroComment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  // Per-instance session cache: keyed by trimmed-lowercase query so the same
  // query never hits the network twice. A Map inside a ref never triggers
  // re-renders and lives as long as the component.
  const recipientCacheRef = useRef<Map<string, Recipient[]>>(new Map());
  // Debounce timer for the search input.
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // AbortController for the in-flight recipient fetch. Cancelled before every
  // new request and on unmount so stale responses can never overwrite state.
  const searchAbortRef = useRef<AbortController | null>(null);

  // True optimistic like: update UI immediately, sync in background, rollback on error.
  const handleLikeToggle = useCallback(async () => {
    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push(`/giris?next=${encodeURIComponent(`/p/${postId}`)}`);
      return;
    }

    if (likePendingRef.current) return;
    likePendingRef.current = true;

    // Snapshot current state for rollback
    const prevLiked = likedByViewer;
    const prevCount = likeCount;

    // Optimistic update — instant feedback
    const nextLiked = !likedByViewer;
    setLikedByViewer(nextLiked);
    setLikeCount(prevCount + (nextLiked ? 1 : -1));
    setLikeAnimating(true);
    setTimeout(() => setLikeAnimating(false), 400);

    try {
      const response = await fetch(`/api/posts/${postId}/like`, {
        method: nextLiked ? "POST" : "DELETE",
      });

      if (!response.ok) {
        // Rollback
        setLikedByViewer(prevLiked);
        setLikeCount(prevCount);
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        pushToast({ type: "error", message: payload.error ?? "Beğeni güncellenemedi." });
      } else {
        // Sync authoritative count from server (avoids drift on concurrent likes)
        const payload = (await response.json().catch(() => ({}))) as {
          likeCount?: number;
          likedByViewer?: boolean;
        };
        if (typeof payload.likeCount === "number") setLikeCount(payload.likeCount);
        if (typeof payload.likedByViewer === "boolean") setLikedByViewer(payload.likedByViewer);
      }
    } catch {
      setLikedByViewer(prevLiked);
      setLikeCount(prevCount);
      pushToast({ type: "error", message: "Beğeni güncellenemedi." });
    } finally {
      likePendingRef.current = false;
    }
  }, [isAuthenticated, router, postId, likedByViewer, likeCount, pushToast]);

  const handleSaveToggle = useCallback(async () => {
    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push(`/giris?next=${encodeURIComponent(`/p/${postId}`)}`);
      return;
    }
    if (saveBusy) return;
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
  }, [isAuthenticated, router, postId, savedByViewer, saveBusy, pushToast]);

  // Double-tap like gesture from DoubleTapLikeSurface
  useEffect(() => {
    function onLikeIntent(event: Event) {
      const custom = event as CustomEvent<{ postId?: string }>;
      if (custom.detail?.postId !== postId) return;
      if (likedByViewer || likePendingRef.current) return;
      void handleLikeToggle();
    }
    window.addEventListener("post:like-intent", onLikeIntent);
    return () => {
      window.removeEventListener("post:like-intent", onLikeIntent);
    };
  }, [handleLikeToggle, likedByViewer, postId]);

  async function handleOpenComments() {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (!nextOpen || comments.length > 0) return;

    setError(null);
    try {
      const response = await fetch(`/api/posts/${postId}/comments?offset=0`, { cache: "no-store" });
      const payload = (await response.json()) as { error?: string; comments?: AstroComment[] };
      if (!response.ok) throw new Error(payload.error ?? "Yorumlar yüklenemedi.");
      const nextComments = payload.comments ?? [];
      setComments(nextComments);
      setCommentCount(nextComments.length);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Yorumlar yüklenemedi.");
    }
  }

  // Cancel any pending debounce + in-flight request, then clean up on unmount.
  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      searchAbortRef.current?.abort();
    };
  }, []);

  const fetchRecipients = useCallback(async (query: string) => {
    const key = query.trim().toLocaleLowerCase("tr-TR");

    // Serve from cache if we already have this query.
    const cached = recipientCacheRef.current.get(key);
    if (cached) {
      setRecipients(cached);
      setShareLoading(false);
      return;
    }

    // Cancel the previous in-flight request before starting a new one.
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    try {
      const response = await fetch(
        `/api/messages/recipients?q=${encodeURIComponent(query.trim())}`,
        { signal: controller.signal, cache: "no-store" },
      );

      // If this controller was aborted before the response arrived, bail — a
      // newer request has already taken ownership of the state.
      if (controller.signal.aborted) return;

      const payload = (await response.json()) as {
        users?: Recipient[];
        error?: string;
      };

      if (!response.ok) throw new Error(payload.error ?? "Kişiler yüklenemedi.");

      const users = payload.users ?? [];
      recipientCacheRef.current.set(key, users);
      setRecipients(users);
    } catch (err) {
      if ((err as Error).name === "AbortError") return; // superseded by newer query
      setError(err instanceof Error ? err.message : "Kişiler yüklenemedi.");
    } finally {
      // Only clear loading if this controller is still the current one.
      if (!controller.signal.aborted) setShareLoading(false);
    }
  }, []);

  function handleRecipientSearchChange(value: string) {
    setRecipientSearch(value);

    // Clear any pending debounce so we don't fire stale queries.
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    // Show loading immediately so the UI never looks frozen.
    setShareLoading(true);

    searchDebounceRef.current = setTimeout(() => {
      void fetchRecipients(value);
    }, 240);
  }

  // Posting a comment straight from the feed. Without this the panel is
  // read-only and the only composer lives on /p/[postId], which the timeline
  // links to but is an extra hop for a one-line reply.
  async function handleCommentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push(`/giris?next=${encodeURIComponent(`/p/${postId}`)}`);
      return;
    }

    const body = commentDraft.trim();
    if (body.length < 2 || commentBusy) return;

    setCommentBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const payload = (await response.json()) as {
        error?: string;
        comments?: AstroComment[];
        commentCount?: number;
      };

      if (!response.ok) throw new Error(payload.error ?? "Yorum paylaşılamadı.");

      setComments(payload.comments ?? []);
      setCommentCount(payload.commentCount ?? commentCount + 1);
      setCommentDraft("");
    } catch (commentError) {
      setError(
        commentError instanceof Error ? commentError.message : "Yorum paylaşılamadı.",
      );
    } finally {
      setCommentBusy(false);
    }
  }

  function openSharePanel() {
    const nextOpen = !shareOpen;
    setShareOpen(nextOpen);

    if (nextOpen) {
      // Pre-populate with the empty-query list (shows all friends) when
      // opening. If we already cached it, this is instant.
      setShareLoading(true);
      void fetchRecipients("");
    } else {
      // Panel closing: cancel any in-flight search and clear the input so
      // the panel starts fresh next time.
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      searchAbortRef.current?.abort();
      setRecipientSearch("");
      setShareLoading(false);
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
          className={`icon-action-button ${likedByViewer ? "is-active" : ""} ${likeAnimating ? "is-animating" : ""}`}
          type="button"
          onClick={() => void handleLikeToggle()}
          aria-label={likedByViewer ? "Beğeniyi kaldır" : "Beğen"}
          aria-pressed={likedByViewer}
        >
          <span className="icon-action-button__icon" aria-hidden="true">
            <Heart
              size={17}
              strokeWidth={2}
              fill={likedByViewer ? "currentColor" : "none"}
            />
          </span>
          <span className="icon-action-button__count">{likeCount}</span>
        </button>

        <button
          className={`icon-action-button ${commentsOpen ? "is-active" : ""}`}
          type="button"
          onClick={() => void handleOpenComments()}
          aria-label="Yorumlar"
          aria-pressed={commentsOpen}
        >
          <span className="icon-action-button__icon" aria-hidden="true">
            <MessageCircle size={17} strokeWidth={2} />
          </span>
          <span className="icon-action-button__count">{commentCount}</span>
        </button>

        <button
          className="icon-action-button"
          type="button"
          onClick={openSharePanel}
          aria-label="Paylaş"
        >
          <span className="icon-action-button__icon" aria-hidden="true">
            <Share2 size={16} strokeWidth={2} />
          </span>
        </button>

        <button
          className={`icon-action-button ${savedByViewer ? "is-active is-active--gold" : ""}`}
          type="button"
          onClick={() => void handleSaveToggle()}
          disabled={saveBusy}
          aria-label={savedByViewer ? "Kaydı kaldır" : "Kaydet"}
          aria-pressed={savedByViewer}
        >
          <span className="icon-action-button__icon" aria-hidden="true">
            <Star
              size={17}
              strokeWidth={2}
              fill={savedByViewer ? "currentColor" : "none"}
            />
          </span>
        </button>
      </div>

      {shareOpen ? (
        <div className="card share-panel">
          <strong className="share-panel__title">Arkadaşına gönder</strong>
          <div className="share-panel__search-wrap">
            <input
              className="share-panel__search-input"
              type="search"
              value={recipientSearch}
              onChange={(e) => handleRecipientSearchChange(e.target.value)}
              placeholder="Arkadaş ara..."
              autoComplete="off"
              spellCheck={false}
              aria-label="Alıcı ara"
            />
            {shareLoading ? (
              <span className="share-panel__spinner" aria-hidden="true" />
            ) : null}
          </div>

          {!shareLoading && recipients.length === 0 ? (
            <p className="tiny-copy share-panel__empty">
              {recipientSearch.trim()
                ? `"${recipientSearch}" için kimse bulunamadı.`
                : "Gönderilecek arkadaş bulunamadı."}
            </p>
          ) : null}

          {recipients.length > 0 ? (
            <div className="sidebar-list share-panel__list">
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
                    className="button--ghost share-panel__send-btn"
                    type="button"
                    disabled={shareBusyId === user.id}
                    onClick={() => void sendPostToFriend(user.id)}
                  >
                    {shareBusyId === user.id ? "Gönderiliyor..." : "Gönder"}
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {commentsOpen ? (
        <div className="card page-stack">
          <strong>Yorumlar</strong>
          {comments.length === 0 ? (
            <p className="tiny-copy">Henüz yorum yok. İlk yorumu sen yaz.</p>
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

          {isAuthenticated ? (
            <form className="inline-comment-form" onSubmit={handleCommentSubmit}>
              <label className="visually-hidden" htmlFor={`inline-comment-${postId}`}>
                Yorumun
              </label>
              <textarea
                id={`inline-comment-${postId}`}
                className="inline-comment-input"
                maxLength={180}
                rows={2}
                placeholder="Bir şey yaz..."
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                disabled={commentBusy}
              />
              <div className="button-row">
                <button
                  className="button"
                  type="submit"
                  disabled={commentBusy || commentDraft.trim().length < 2}
                >
                  {commentBusy ? "Gönderiliyor..." : "Yorum Yap"}
                </button>
                <Link className="button--muted" href={`/p/${postId}`}>
                  Tümünü gör
                </Link>
              </div>
            </form>
          ) : (
            <p className="tiny-copy">
              Yorum yapmak için <Link href={`/giris?next=${encodeURIComponent(`/p/${postId}`)}`}>giriş yap</Link>.
            </p>
          )}
        </div>
      ) : null}

      {error ? <p className="message--error">{error}</p> : null}
      {!isAuthenticated ? <p className="tiny-copy">Beğenmek ve yorum yapmak için giriş yap.</p> : null}
    </div>
  );
}
