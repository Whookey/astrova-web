import Image from "next/image";
import Link from "next/link";
import type { AstroComment, AstroPost } from "@/lib/domain/astrova";
import { formatDateTime, formatRelativeDate } from "@/lib/format/date";
import { ReportAction } from "@/components/safety/report-action";
import { formatPostKind, formatZodiacSign } from "@/lib/format/astrova";
import { PostActions } from "./post-actions";
import { PostAvatar } from "./post-avatar";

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

  return (
    <article className="card post-card">
      <header className="post-header">
        <div className="author-row">
          <PostAvatar profile={profile} />
          <div className="author-copy">
            <strong className="author-name">
              {profile?.display_name ?? "Astrova kullanıcısı"}
            </strong>
            <Link className="author-handle" href={`/u/${profile?.username ?? "unknown"}`}>
              @{profile?.username ?? "unknown"}
            </Link>
            <div className="meta-row">
              <span className="meta-chip">{formatZodiacSign(profile?.zodiac_sign)}</span>
              <span className="meta-chip">Yıldız Seviyesi {profile?.star_level ?? 1}</span>
              {profile?.total_stars !== null && profile?.total_stars !== undefined ? (
                <span className="meta-chip">Toplam Yıldız {profile.total_stars}</span>
              ) : null}
            </div>
          </div>
        </div>
        <time className="pill" dateTime={post.created_at} title={formatDateTime(post.created_at)}>
          {formatRelativeDate(post.created_at)}
        </time>
      </header>
      <div className="page-stack">
        {post.room_zodiac_sign ? (
          <Link className="eyebrow" href={`/odalar/${post.room_zodiac_sign}`}>
            {formatZodiacSign(post.room_zodiac_sign)} odası
          </Link>
        ) : null}
        <p className="post-body">{post.body}</p>
        {post.image_urls.length > 0 ? (
          <div className="post-media-grid">
            {post.image_urls.map((imageUrl, index) => (
              <Image
                key={`${post.id}-${imageUrl}`}
                className="post-media"
                src={imageUrl}
                alt={`@${profile?.username ?? "astrova"} kullanıcısının gönderi görseli ${index + 1}`}
                width={1200}
                height={1200}
              />
            ))}
          </div>
        ) : null}
      </div>
      <footer className="post-footer">
        <div className="meta-row">
          <span className="meta-chip">{post.like_count} beğeni</span>
          <span className="meta-chip">{post.comment_count} yorum</span>
          <span className="meta-chip">{formatPostKind(post.kind)}</span>
        </div>
        <div className="inline-actions">
          {profile ? (
            <Link className="button--muted" href={`/u/${profile.username}`}>
              Profili Gör
            </Link>
          ) : null}
          <ReportAction
            targetType="post"
            targetId={post.id}
            isAuthenticated={isAuthenticated}
            compact
          />
        </div>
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
                  <time
                    dateTime={comment.created_at}
                    title={formatDateTime(comment.created_at)}
                  >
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
  );
}
