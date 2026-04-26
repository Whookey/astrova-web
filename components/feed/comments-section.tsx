"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AstroCommentPage, AstroProfile } from "@/lib/domain/astrova";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime, formatRelativeDate } from "@/lib/format/date";
import { formatZodiacSign } from "@/lib/format/astrova";
import { ReportAction } from "@/components/safety/report-action";
import { PostAvatar } from "./post-avatar";

type CommentsSectionProps = {
  postId: string;
  initialPage: AstroCommentPage;
  currentProfile: AstroProfile | null;
};

export function CommentsSection({
  postId,
  initialPage,
  currentProfile,
}: Readonly<CommentsSectionProps>) {
  const router = useRouter();
  const [comments, setComments] = useState(initialPage.comments);
  const [hasMore, setHasMore] = useState(initialPage.hasMore);
  const [nextOffset, setNextOffset] = useState(initialPage.nextOffset);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        body: JSON.stringify({ body: draft }),
      });

      const payload = (await response.json()) as AstroCommentPage & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Yorum paylaşılamadı.");
      }

      setComments(payload.comments ?? comments);
      setHasMore(Boolean(payload.hasMore));
      setNextOffset(Number(payload.nextOffset ?? comments.length));
      setDraft("");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Yorum paylaşılamadı.",
      );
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
      setError(
        submitError instanceof Error ? submitError.message : "Yorum silinemedi.",
      );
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
        <div className="comment-list">
          {comments.map((comment) => {
            const canDelete = currentProfile?.id === comment.user_id;
            return (
              <div key={comment.id} className="comment-card comment-card--rich">
                <div className="author-row">
                  <PostAvatar profile={comment.author ?? null} className="avatar avatar--comment" />
                  <div className="author-copy">
                    <strong className="author-name">
                      {comment.author?.display_name ?? "Astrova kullanıcısı"}
                    </strong>
                    <span className="comment-meta">
                      @{comment.author?.username ?? "unknown"} /{" "}
                      {formatZodiacSign(comment.author?.zodiac_sign)} /{" "}
                      Seviye {comment.author?.star_level ?? 1} /{" "}
                      <time dateTime={comment.created_at} title={formatDateTime(comment.created_at)}>
                        {formatRelativeDate(comment.created_at)}
                      </time>
                    </span>
                  </div>
                  {canDelete ? (
                    <button
                      className="button--muted"
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(comment.id)}
                    >
                      Sil
                    </button>
                  ) : currentProfile ? (
                    <ReportAction targetType="comment" targetId={comment.id} isAuthenticated compact />
                  ) : null}
                </div>
                <p className="comment-body">{comment.body}</p>
              </div>
            );
          })}
        </div>
      )}

      {hasMore ? (
        <div className="load-more-row">
          <button className="button--ghost" type="button" onClick={handleLoadMore} disabled={loadingMore}>
            {loadingMore ? "Yorumlar yükleniyor..." : "Daha fazla yorum"}
          </button>
        </div>
      ) : null}

      {!currentProfile ? (
        <EmptyState
          icon="AUTH"
          title="Yorum yapmak için giriş yap."
          description="Okuma açık, yorum paylaşımı ise giriş gerektirir."
        />
      ) : (
        <form className="card comment-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="comment-body">Yorum ekle</label>
            <textarea
              id="comment-body"
              name="comment-body"
              maxLength={180}
              value={draft}
              placeholder="Düşünceni kısa ve net paylaş..."
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <div className="button-row">
            <button className="button" type="submit" disabled={busy || draft.trim().length < 2}>
              {busy ? "Paylaşılıyor..." : "Yorum Yap"}
            </button>
          </div>
        </form>
      )}

      {error ? <p className="message--error">{error}</p> : null}
    </div>
  );
}
