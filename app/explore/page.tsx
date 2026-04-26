import type { Metadata } from "next";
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
  title: "Keşfet",
  description:
    "Gerçek Astrova profillerini, popüler gönderileri ve topluluktaki burç enerjisini keşfet.",
  alternates: {
    canonical: "/kesfet",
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
        <span className="eyebrow">Keşfet</span>
        <h1 className="page-title">Toplulukta öne çıkanları keşfet.</h1>
        <p className="page-copy">
          Popüler gönderiler, yeni kullanıcılar ve burçlara göre görünen gerçek profiller
          burada yer alır.
        </p>
      </header>

      <div className="community-layout">
        {!publicEnvAvailable ? (
          <EmptyState
            icon="ENV"
            title="Keşfet sayfası henüz bağlanamadı."
            description="Gerçek verileri göstermek için gerekli Supabase istemci ayarları eksik."
            action={<ButtonLink href="/kayit-ol">Kayıt ol</ButtonLink>}
          />
        ) : (
          <div className="page-stack">
            <SectionTitle
              title="Popüler gönderiler"
              copy="Bu alan yalnızca gerçek açık gönderilerden oluşur."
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
