import type { Metadata } from "next";
import { CreatePostForm } from "@/components/feed/create-post-form";
import { FeedTimeline } from "@/components/feed/feed-timeline";
import { CommunitySidebar } from "@/components/layout/community-sidebar";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionTitle } from "@/components/ui/section-title";
import { publicEnvAvailable } from "@/lib/config/env";
import { getZodiacRoomSummaries } from "@/lib/queries/astrology";
import { getFeedPage } from "@/lib/queries/community";
import { getCurrentUserProfile, getDiscoverProfiles } from "@/lib/queries/profiles";

export const metadata: Metadata = {
  title: "Topluluk",
  description: "Topluluk akışına katıl, paylaşım yap ve yeni insanlarla tanış.",
  alternates: {
    canonical: "/topluluk",
  },
};

export default async function ExplorePage() {
  const [currentProfile, feedPage, suggestedProfiles, rooms] = publicEnvAvailable
    ? await Promise.all([
        getCurrentUserProfile(),
        getFeedPage(),
        getDiscoverProfiles(),
        getZodiacRoomSummaries(),
      ])
    : [null, { posts: [], hasMore: false, nextOffset: 0 }, [], []];

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Topluluk</span>
        <h1 className="page-title">Topluluk akışı</h1>
        <p className="page-copy">Paylaşımları takip et, istersen sen de bir şeyler yaz.</p>
      </header>

      <div className="community-layout">
        {!publicEnvAvailable ? (
          <EmptyState
            icon="ENV"
            title="Topluluk şu an açılamadı."
            description="Birazdan tekrar deneyebilirsin."
            action={<ButtonLink href="/kayit-ol">Kayıt ol</ButtonLink>}
          />
        ) : (
          <div className="page-stack">
            {currentProfile ? <CreatePostForm currentProfile={currentProfile} /> : null}
            <SectionTitle
              title={currentProfile ? "Akış" : "Herkese açık paylaşımlar"}
              copy={
                currentProfile
                  ? "Yeni paylaşımlar burada toplanır."
                  : "Katıldığında sen de paylaşım yapabilirsin."
              }
            />
            <FeedTimeline
              key={`${feedPage.nextOffset}-${feedPage.posts[0]?.id ?? "empty"}`}
              initialPage={feedPage}
              isAuthenticated={Boolean(currentProfile)}
            />
          </div>
        )}
        <CommunitySidebar
          currentProfile={currentProfile}
          feedPosts={feedPage.posts}
          rooms={rooms}
          suggestedProfiles={suggestedProfiles}
        />
      </div>
    </div>
  );
}
