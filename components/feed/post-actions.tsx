"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type PostActionsProps = {
  postId: string;
  initialLikeCount: number;
  initialCommentCount: number;
  initialLikedByViewer: boolean;
  isAuthenticated: boolean;
};

export function PostActions({
  postId,
  initialLikeCount,
  initialCommentCount,
  initialLikedByViewer,
  isAuthenticated,
}: Readonly<PostActionsProps>) {
  const router = useRouter();
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [likedByViewer, setLikedByViewer] = useState(initialLikedByViewer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLikeToggle() {
    if (!isAuthenticated) {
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
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Beğeni güncellenemedi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="post-actions-stack">
      <div className="inline-actions">
        <button className="button--muted" type="button" onClick={handleLikeToggle} disabled={busy}>
          {busy
            ? "Kaydediliyor..."
            : likedByViewer
              ? `Beğeniden Çık (${likeCount})`
              : `Beğen (${likeCount})`}
        </button>
        <Link className="button--ghost" href={`/p/${postId}`}>
          Yorumlar ({initialCommentCount})
        </Link>
      </div>
      {error ? <p className="message--error">{error}</p> : null}
      {!isAuthenticated ? (
        <p className="tiny-copy">Gönderileri beğenmek ve yorumlara katılmak için giriş yap.</p>
      ) : null}
    </div>
  );
}
