"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { AstroComment, AstroPost } from "@/lib/domain/astrova";
import { ReportAction } from "@/components/safety/report-action";
import { formatDateTime, formatRelativeDate } from "@/lib/format/date";
import { formatZodiacSign } from "@/lib/format/astrova";
import { DoubleTapLikeSurface } from "./double-tap-like-surface";
import { PostActions } from "./post-actions";
import { PostAvatar } from "./post-avatar";

function PostLightbox({ url, onClose }: { url: string; onClose: () => void }) {
  return (
    <div
      className="post-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Tam ekran görsel"
      onClick={onClose}
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
      tabIndex={0}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt="Tam ekran gönderi görseli"
        className="post-lightbox__img"
        onClick={(e) => e.stopPropagation()}
      />
      <button className="post-lightbox__close" type="button" onClick={onClose} aria-label="Kapat">
        ✕
      </button>
    </div>
  );
}

export function PostCard({
  post,
  commentPreview,
  isAuthenticated = false,
}: Readonly<{
  post: AstroPost;
  commentPreview?: AstroComment[];
  isAuthenticated?: boolean;
}>) {
  const profile = post.author ?? null;
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  return (
    <>
      <article className="card post-card">
        <header className="post-header">
          <div className="author-row">
            <PostAvatar profile={profile} zoomable />
            <div className="author-copy">
              <Link className="author-name-link" href={`/u/${profile?.username ?? "unknown"}`}>
                <strong className="author-name">{profile?.display_name ?? "Astrova kullanıcısı"}</strong>
                {/* Editorial accounts are labelled so curated Astrova content is
                    never read as a member's own post. */}
                {profile?.is_official ? (
                  <span className="official-badge" title="Astrova resmi hesabı">
                    Resmi
                  </span>
                ) : null}
              </Link>
              <Link className="author-handle" href={`/u/${profile?.username ?? "unknown"}`}>
                @{profile?.username ?? "unknown"}
              </Link>
              <div className="meta-row">
                <span className="meta-chip">{formatZodiacSign(profile?.zodiac_sign)}</span>
                <span className="meta-chip">⭐ {profile?.star_level ?? 1}</span>
                {profile?.total_stars !== null && profile?.total_stars !== undefined ? (
                  <span className="meta-chip">{profile.total_stars} yıldız</span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="post-header-actions">
            {/* The timestamp doubles as the post's permalink — the usual
                convention, and until now nothing in the timeline linked to
                /p/[postId] at all, leaving the detail page unreachable. */}
            <Link className="pill post-permalink" href={`/p/${post.id}`}>
              <time dateTime={post.created_at} title={formatDateTime(post.created_at)}>
                {formatRelativeDate(post.created_at)}
              </time>
            </Link>
            <ReportAction
              targetType="post"
              targetId={post.id}
              isAuthenticated={isAuthenticated}
              compact
              triggerLabel="⋯"
              triggerClassName="kebab-button"
            />
          </div>
        </header>

        <div className="page-stack">
          {post.room_zodiac_sign ? (
            <Link className="eyebrow" href={`/odalar/${post.room_zodiac_sign}`}>
              {formatZodiacSign(post.room_zodiac_sign)} Odası
            </Link>
          ) : null}
          <DoubleTapLikeSurface postId={post.id}>
            <p className="post-body">{post.body}</p>
          </DoubleTapLikeSurface>
          {post.image_urls.length > 0 ? (
            <DoubleTapLikeSurface postId={post.id} className="post-media-grid">
              {post.image_urls.map((imageUrl, index) => (
                <button
                  key={`${post.id}-${imageUrl}`}
                  type="button"
                  className="post-media-btn"
                  aria-label={`Görseli tam ekran aç ${index + 1}`}
                  onClick={() => setLightboxUrl(imageUrl)}
                >
                  <Image
                    className="post-media"
                    src={imageUrl}
                    alt={`Gönderi görseli ${index + 1}`}
                    width={1200}
                    height={1200}
                  />
                </button>
              ))}
            </DoubleTapLikeSurface>
          ) : null}
        </div>

        <footer className="post-footer">
          <PostActions
            postId={post.id}
            initialLikeCount={post.like_count}
            initialCommentCount={post.comment_count}
            initialLikedByViewer={Boolean(post.liked_by_viewer)}
            isAuthenticated={isAuthenticated}
          />
          {commentPreview && commentPreview.length > 0 ? (
            <div className="comment-list">
              {commentPreview.map((comment) => (
                <div key={comment.id} className="comment-card">
                  <span className="comment-meta">
                    @{comment.author?.username ?? "unknown"} /{" "}
                    <time dateTime={comment.created_at} title={formatDateTime(comment.created_at)}>
                      {formatRelativeDate(comment.created_at)}
                    </time>
                  </span>
                  <p className="comment-body">{comment.body}</p>
                </div>
              ))}
            </div>
          ) : null}
        </footer>
      </article>

      {lightboxUrl ? (
        <PostLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      ) : null}
    </>
  );
}
