"use client";

import { useState } from "react";
import type { AstroFeedPage, AstroPost, ZodiacSign } from "@/lib/domain/astrova";
import { EmptyState } from "@/components/ui/empty-state";
import { PostCard } from "./post-card";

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

  async function handleLoadMore() {
    setBusy(true);
    setError(null);

    try {
      const params = new URLSearchParams({ offset: String(nextOffset) });
      if (roomSign) {
        params.set("roomSign", roomSign);
      }

      const response = await fetch(`/api/posts?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        error?: string;
        posts?: AstroPost[];
        hasMore?: boolean;
        nextOffset?: number;
      };

      if (!response.ok || !payload.posts) {
        throw new Error(payload.error ?? "Akış yüklenemedi.");
      }

      const nextPosts = payload.posts;
      setPosts((current) => [
        ...current,
        ...nextPosts.filter((post) => !current.some((item) => item.id === post.id)),
      ]);
      setHasMore(Boolean(payload.hasMore));
      setNextOffset(Number(payload.nextOffset ?? nextOffset));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Akış yüklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  if (posts.length === 0) {
    return (
      <EmptyState
        icon="FEED"
        title={roomSign ? "Bu odada henüz paylaşım yok." : "Henüz gönderi yok."}
        description={
          roomSign ? "İlk paylaşımı sen yap." : "İlk paylaşımı sen yap."
        }
      />
    );
  }

  return (
    <div className="page-stack">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} isAuthenticated={isAuthenticated} />
      ))}
      {error ? <p className="message--error">{error}</p> : null}
      {hasMore ? (
        <div className="load-more-row">
          <button className="button--ghost" type="button" onClick={handleLoadMore} disabled={busy}>
            {busy ? "Yükleniyor..." : "Daha fazla gönderi"}
          </button>
        </div>
      ) : null}
      {!hasMore && posts.length > 0 ? (
        <p className="tiny-copy timeline-end">Şimdilik en güncel gönderileri gördün.</p>
      ) : null}
    </div>
  );
}
