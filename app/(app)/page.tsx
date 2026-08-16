import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CommunityFeedShell } from "@/components/feed/community-feed-shell";
import { PostAvatar } from "@/components/feed/post-avatar";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/section-title";
import { publicEnvAvailable } from "@/lib/config/env";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getDailyHoroscopeSummary } from "@/lib/queries/astrology";
import { getFeedPage } from "@/lib/queries/community";
import type { ZodiacSign } from "@/lib/domain/astrova";
import { getCurrentUserProfile, getDiscoverProfiles } from "@/lib/queries/profiles";
import { HomeLanding } from "@/components/public/home-landing";
import { getDateKey } from "@/lib/time/date-key";

// Streams in after the rest of the page renders — doesn't block the feed.
async function DailySummaryText({ zodiacSign }: { zodiacSign: ZodiacSign }) {
  const summary = await getDailyHoroscopeSummary(zodiacSign);
  return (
    <p className="page-copy">
      {summary?.short_summary ?? "Günlük yorum hazırlanıyor. Biraz sonra tekrar bak."}
    </p>
  );
}

// The homepage is the site's primary indexable page. Signed-out visitors get
// the public landing content below; signed-in users get their dashboard at the
// same URL. A crawler always sees the signed-out version.
export const metadata: Metadata = {
  // `absolute` opts out of the root layout's "%s | Astrova" template, which
  // would otherwise render "Astrova — ... | Astrova".
  title: { absolute: "Astrova — Günlük Burç Yorumları ve Burç Uyumu" },
  description:
    "12 burcun günlük yorumu, 144 burç uyumu analizi ve ücretsiz burç hesaplama araçları. Burcunu seç, bugüne nereden başlayacağını gör.",
  alternates: { canonical: "/" },
};

function MiniProfileCard({
  username,
  displayName,
  zodiacSign,
  starLevel,
  avatarUrl,
}: Readonly<{
  username: string;
  displayName: string;
  zodiacSign: string;
  starLevel: number;
  avatarUrl: string | null;
}>) {
  return (
    <Card className="page-stack mini-profile-card mini-profile-card--compact">
      <div className="profile-summary">
        <PostAvatar
          profile={{
            id: username,
            username,
            display_name: displayName,
            zodiac_sign: zodiacSign as ZodiacSign,
            avatar_url: avatarUrl,
            bio: null,
            xp_total: 0,
            follower_count: 0,
            following_count: 0,
            friend_count: 0,
            total_stars: null,
            star_level: starLevel,
          }}
          className="avatar"
        />
        <div className="profile-copy">
          <strong className="profile-name">{displayName}</strong>
          <Link className="profile-handle" href={`/u/${username}`}>
            @{username}
          </Link>
          <span className="tiny-copy">
            {formatZodiacSign(zodiacSign)} · Seviye {starLevel}
          </span>
        </div>
      </div>
      <ButtonLink href={`/u/${username}`} variant="ghost">
        Profile git
      </ButtonLink>
    </Card>
  );
}

export default async function HomePage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ status?: string }> }>) {
  const status = (await searchParams).status;
  // All three are independent — fetch in parallel. Daily summary streams separately.
  const [currentProfile, feedPage, suggestedProfiles] = publicEnvAvailable
    ? await Promise.all([getCurrentUserProfile(), getFeedPage(), getDiscoverProfiles()])
    : [null, { posts: [], hasMore: false, nextOffset: 0 }, []];

  return (
    <div className="page-stack">
      {status === "post-created" ? (
        <p className="message--success" role="status">
          Paylaşımın başarıyla yayınlandı. Akış güncellendi.
        </p>
      ) : null}
      {currentProfile ? (
        <div className="home-dashboard home-dashboard--minimal">
          <div className="home-dashboard__main page-stack">
            <section className="hero-card community-hero community-hero--compact community-hero--home-small">
              <span className="eyebrow">{formatZodiacSign(currentProfile.zodiac_sign)}</span>
              <h1 className="page-title">Bugün senden ne istiyor?</h1>
              <Suspense
                fallback={
                  <p className="page-copy">Günlük yorum hazırlanıyor…</p>
                }
              >
                <DailySummaryText zodiacSign={currentProfile.zodiac_sign as ZodiacSign} />
              </Suspense>
              <div className="hero-actions">
                <ButtonLink href="/gunluk-burcum">Yorumu aç</ButtonLink>
                <ButtonLink href={`/odalar/${currentProfile.zodiac_sign}`} variant="ghost">
                  Burç Odam
                </ButtonLink>
              </div>
            </section>

            <SectionTitle title={currentProfile ? "Topluluk" : "Herkese açık paylaşımlar"} />
            <CommunityFeedShell currentProfile={currentProfile} initialPage={feedPage} />
          </div>

          <aside className="home-dashboard__aside page-stack" aria-label="Kompakt profil ve öneriler">
            <MiniProfileCard
              username={currentProfile.username}
              displayName={currentProfile.display_name}
              zodiacSign={currentProfile.zodiac_sign}
              starLevel={currentProfile.star_level}
              avatarUrl={currentProfile.avatar_url}
            />

            {suggestedProfiles.length > 0 ? (
              <Card className="page-stack">
                <SectionTitle title="Önerilen kişiler" />
                <div className="sidebar-list">
                  {suggestedProfiles.slice(0, 2).map((profile) => (
                    <Link key={profile.id} href={`/u/${profile.username}`} className="sidebar-row sidebar-row--compact">
                      <PostAvatar profile={profile} className="avatar" />
                      <div className="sidebar-row__copy">
                        <strong className="author-name">{profile.display_name}</strong>
                        <span className="author-handle">@{profile.username}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </Card>
            ) : null}
          </aside>
        </div>
      ) : (
        <HomeLanding dateKey={getDateKey()} />
      )}
    </div>
  );
}

