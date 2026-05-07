"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AstroCommentPage, AstroProfile } from "@/lib/domain/astrova";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime, formatRelativeDate } from "@/lib/format/date";
import { formatZodiacSign } from "@/lib/format/astrova";
import { ReportAction } from "@/components/safety/report-action";
import { useToast } from "@/components/ui/toast-provider";
import { PostAvatar } from "./post-avatar";

type CommentsSectionProps = {
  postId: string;
  postOwnerId: string;
  initialPage: AstroCommentPage;
  currentProfile: AstroProfile | null;
};

export function CommentsSection({ postId, postOwnerId, initialPage, currentProfile }: Readonly<CommentsSectionProps>) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [comments, setComments] = useState(initialPage.comments);
  const [hasMore, setHasMore] = useState(initialPage.hasMore);
  const [nextOffset, setNextOffset] = useState(initialPage.nextOffset);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; username: string } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const commentsByParent = comments.reduce<Record<string, typeof comments>>((acc, item) => {
    const key = item.parent_id ?? "root";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  function renderCommentBranch(parentId: string | null, depth = 0): React.ReactNode {
    const key = parentId ?? "root";
    const branch = commentsByParent[key] ?? [];
    if (branch.length === 0) return null;
    return branch.map((comment) => {
      const canDelete = Boolean(
        currentProfile?.id &&
          (currentProfile.id === comment.user_id || currentProfile.id === postOwnerId),
      );
      return (
        <div
          key={comment.id}
          className={`comment-card comment-card--rich ${depth > 0 ? "comment-card--reply" : ""}`}
          style={depth > 0 ? { marginLeft: `${Math.min(depth, 4) * 22}px` } : undefined}
        >
          <div className="comment-thread-row">
            <Link href={`/u/${comment.author?.username ?? "unknown"}`} aria-label="Profili aç">
              <PostAvatar profile={comment.author ?? null} className="avatar avatar--comment" />
            </Link>
            <div className="comment-thread-main">
              <p className="comment-thread-line">
                <Link href={`/u/${comment.author?.username ?? "unknown"}`}>
                  <strong className="author-name">{comment.author?.display_name ?? "Astrova kullanıcısı"}</strong>
                </Link>
                <span className="comment-body-inline">{comment.body}</span>
              </p>
              <div className="comment-thread-meta">
                <time dateTime={comment.created_at} title={formatDateTime(comment.created_at)}>
                  {formatRelativeDate(comment.created_at)}
                </time>
                <span>@{comment.author?.username ?? "unknown"}</span>
                <span>{formatZodiacSign(comment.author?.zodiac_sign)}</span>
                <span>Seviye {comment.author?.star_level ?? 1}</span>
              </div>
            </div>
          </div>
          <div className="comment-thread-actions">
            {currentProfile ? (
              <button
                className="button--ghost"
                type="button"
                disabled={busy}
                onClick={() =>
                  setReplyTo({
                    id: comment.id,
                    username: comment.author?.username ?? "unknown",
                  })
                }
              >
                Yanıtla
              </button>
            ) : null}
            {canDelete ? (
              <button className="button--muted" type="button" disabled={busy} onClick={() => handleDelete(comment.id)}>
                Sil
              </button>
            ) : currentProfile ? (
              <ReportAction targetType="comment" targetId={comment.id} isAuthenticated compact />
            ) : null}
          </div>
          {renderCommentBranch(comment.id, depth + 1)}
        </div>
      );
    });
  }

  async function reloadComments(offset = 0) {
    const response = await fetch(`/api/posts/${postId}/comments?offset=${offset}`, {
      cache: "no-store",
    });

    const payload = (await response.json()) as AstroCommentPage & { error?: string };
    if (!response.ok) {
      throw new Error(payload.error ?? "Yorumlar yüklenemedi.");
    }

    return payload;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentProfile || busy) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ body: draft, parentId: replyTo?.id ?? null }),
      });

      const payload = (await response.json()) as AstroCommentPage & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Yorum gönderilemedi.");
      }

      setComments(payload.comments ?? comments);
      setHasMore(Boolean(payload.hasMore));
      setNextOffset(Number(payload.nextOffset ?? comments.length));
      setDraft("");
      setReplyTo(null);
      router.refresh();
    } catch (submitError) {
      pushToast({ type: "error", message: "Yorum gönderilemedi." });
      setError(submitError instanceof Error ? submitError.message : "Yorum gönderilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(commentId: string) {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/posts/${postId}/comments/${commentId}`, {
        method: "DELETE",
      });

      const payload = (await response.json()) as AstroCommentPage & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Yorum silinemedi.");
      }

      setComments(payload.comments ?? []);
      setHasMore(Boolean(payload.hasMore));
      setNextOffset(Number(payload.nextOffset ?? 0));
      router.refresh();
    } catch (submitError) {
      pushToast({ type: "error", message: "Yorum silinemedi." });
      setError(submitError instanceof Error ? submitError.message : "Yorum silinemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadMore() {
    setLoadingMore(true);
    setError(null);

    try {
      const payload = await reloadComments(nextOffset);
      setComments((current) => [
        ...current,
        ...payload.comments.filter((comment) => !current.some((item) => item.id === comment.id)),
      ]);
      setHasMore(payload.hasMore);
      setNextOffset(payload.nextOffset);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Yorumlar yüklenemedi.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="page-stack">
      {comments.length === 0 ? (
        <EmptyState icon="CM" title="Henüz yorum yok." description="İlk yorumu sen yaz." />
      ) : (
        <div className="comment-list">{renderCommentBranch(null, 0)}</div>
      )}

      {hasMore ? (
        <div className="load-more-row">
          <button className="button--ghost" type="button" onClick={handleLoadMore} disabled={loadingMore}>
            {loadingMore ? "Yükleniyor..." : "Daha Fazla Yorum"}
          </button>
        </div>
      ) : null}

      {!currentProfile ? (
        <EmptyState icon="AUTH" title="Yorum yapmak için giriş yap." description="Okuyabilirsin, yorum için hesabınla devam et." />
      ) : (
        <form className="card comment-form" onSubmit={handleSubmit}>
          {replyTo ? (
            <div className="comment-reply-banner">
              <span>@{replyTo.username} yorumuna yanıt yazıyorsun.</span>
              <button className="button--muted" type="button" onClick={() => setReplyTo(null)}>
                Vazgeç
              </button>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="comment-body">Yorumun</label>
            <textarea
              id="comment-body"
              name="comment-body"
              maxLength={180}
              value={draft}
              placeholder="Bir şey yaz..."
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <div className="button-row">
            <button className="button" type="submit" disabled={busy || draft.trim().length < 2}>
              {busy ? "Gönderiliyor..." : "Yorum Yap"}
            </button>
          </div>
        </form>
      )}

      {error ? <p className="message--error">{error}</p> : null}
    </div>
  );
}
