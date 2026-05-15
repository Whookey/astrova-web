"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AstroFeedPage, AstroPost, ZodiacSign } from "@/lib/domain/astrova";
import { EmptyState } from "@/components/ui/empty-state";
import { PostCard } from "./post-card";

function PostSkeleton() {
  return (
    <div className="card post-card post-skeleton" aria-hidden="true">
      <div className="post-skeleton__header">
        <div className="post-skeleton__avatar" />
        <div className="post-skeleton__meta">
          <div className="post-skeleton__line post-skeleton__line--wide" />
          <div className="post-skeleton__line" />
        </div>
      </div>
      <div className="post-skeleton__body">
        <div className="post-skeleton__line post-skeleton__line--full" />
        <div className="post-skeleton__line post-skeleton__line--wide" />
        <div className="post-skeleton__line post-skeleton__line--medium" />
      </div>
    </div>
  );
}

export function FeedTimeline({
  initialPage,
  isAuthenticated,
  roomSign,
}: Readonly<{
  initialPage: AstroFeedPage;
  isAuthenticated: boolean;
  roomSign?: ZodiacSign | null;
}>) {
  const [posts, setPosts] = useState<AstroPost[]>(initialPage.posts);
  const [hasMore, setHasMore] = useState(initialPage.hasMore);
  const [nextOffset, setNextOffset] = useState(initialPage.nextOffset);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const loadMore = useCallback(async () => {
    if (busy || !hasMore) return;
    setBusy(true);
    setError(null);

    try {
      const params = new URLSearchParams({ offset: String(nextOffset) });
      if (roomSign) params.set("roomSign", roomSign);

      const response = await fetch(`/api/posts?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        success?: boolean;
        data?: AstroFeedPage | null;
        error?: { message?: string } | string;
      };

      const messageFromApi =
        typeof payload.error === "string" ? payload.error : payload.error?.message;
      const nextPage = payload.data;

      if (!response.ok || !nextPage) {
        throw new Error(messageFromApi ?? "Akış yüklenemedi.");
      }

      setPosts((current) => [
        ...current,
        ...nextPage.posts.filter((post) => !current.some((item) => item.id === post.id)),
      ]);
      setHasMore(nextPage.hasMore);
      setNextOffset(nextPage.nextOffset);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Akış yüklenemedi.");
    } finally {
      setBusy(false);
    }
  }, [busy, hasMore, nextOffset, roomSign]);

  // IntersectionObserver — triggers load when sentinel enters viewport
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "300px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  if (posts.length === 0) {
    return (
      <EmptyState
        icon="FEED"
        title={roomSign ? "Bu odada henüz paylaşım yok." : "Henüz paylaşım yok."}
        description="İlk paylaşımı sen yap."
      />
    );
  }

  return (
    <div className="page-stack">
      {posts.map((post, index) => (
        <div
          key={post.id}
          className="feed-item-enter"
          style={{ animationDelay: `${Math.min(index, 5) * 40}ms` }}
        >
          <PostCard post={post} isAuthenticated={isAuthenticated} />
        </div>
      ))}

      {error ? (
        <div className="feed-error-row">
          <p className="message--error">{error}</p>
          <button className="button--ghost" type="button" onClick={() => void loadMore()}>
            Tekrar dene
          </button>
        </div>
      ) : null}

      {/* Sentinel div — observed by IntersectionObserver */}
      {hasMore ? <div ref={sentinelRef} className="feed-sentinel" aria-hidden="true" /> : null}

      {busy ? (
        <div className="feed-loading-skeletons">
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : null}

      {!hasMore && posts.length > 0 ? (
        <p className="tiny-copy timeline-end">Şimdilik bu kadar.</p>
      ) : null}
    </div>
  );
}
