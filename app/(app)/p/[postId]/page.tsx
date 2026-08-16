import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CommentsSection } from "@/components/feed/comments-section";
import { PostCard } from "@/components/feed/post-card";
import { publicSiteUrl } from "@/lib/config/env";
import { getCurrentUserProfile } from "@/lib/queries/profiles";
import { getCommentsForPost, getPostById } from "@/lib/queries/community";

type PageProps = {
  params: Promise<{ postId: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { postId } = await params;
  const post = await getPostById(postId);

  if (!post) {
    return {
      title: "Gönderi bulunamadı",
      robots: { index: false, follow: false },
    };
  }

  const username = post.author?.username ?? "astrova";
  const preview = post.body.trim().slice(0, 120) || "Astrova topluluk gönderisi";
  const canonical = new URL(`/p/${post.id}`, publicSiteUrl).toString();

  return {
    title: `@${username}: ${preview}`,
    description: preview,
    robots: { index: false, follow: false },
    alternates: {
      canonical,
    },
    openGraph: {
      title: `@${username} | Astrova`,
      description: preview,
      url: canonical,
      type: "article",
    },
  };
}

export default async function PostDetailPage({ params }: PageProps) {
  const { postId } = await params;
  const [currentProfile, post] = await Promise.all([
    getCurrentUserProfile(),
    getPostById(postId),
  ]);

  if (!post) {
    notFound();
  }

  const commentsPage = await getCommentsForPost(postId, { offset: 0, limit: 20 });

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Gönderi</span>
        <h1 className="page-title">Topluluk gönderisi</h1>
        <p className="page-copy">
          Gönderi detayı ve yorumlar gerçek Astrova verileriyle gösterilir.
        </p>
      </header>
      <PostCard post={post} isAuthenticated={Boolean(currentProfile)} />
      <CommentsSection
        postId={postId}
        postOwnerId={post.user_id}
        initialPage={commentsPage}
        currentProfile={currentProfile}
      />
    </div>
  );
}
