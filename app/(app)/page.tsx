import type { Metadata } from "next";
import Link from "next/link";
import { PostCard } from "@/components/feed/post-card";
import { PostAvatar } from "@/components/feed/post-avatar";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionTitle } from "@/components/ui/section-title";
import { publicEnvAvailable } from "@/lib/config/env";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getDailyHoroscopeSummary } from "@/lib/queries/astrology";
import { getFeedPage } from "@/lib/queries/community";
import { getCurrentUserProfile, getDiscoverProfiles } from "@/lib/queries/profiles";

export const metadata: Metadata = {
  title: "Ana Sayfa",
  description: "Günlük yorumunu gör ve topluluğa katıl.",
  robots: {
    index: false,
    follow: false,
  },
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
            zodiac_sign: zodiacSign as never,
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

export default async function HomePage() {
  const [currentProfile, feedPage, suggestedProfiles] = publicEnvAvailable
    ? await Promise.all([
        getCurrentUserProfile(),
        getFeedPage(),
        getDiscoverProfiles(),
      ])
    : [null, { posts: [], hasMore: false, nextOffset: 0 }, []];
  const dailySummary = currentProfile
    ? await getDailyHoroscopeSummary(currentProfile.zodiac_sign)
    : null;

  return (
    <div className="page-stack">
      {currentProfile ? (
        <div className="home-dashboard home-dashboard--minimal">
          <div className="home-dashboard__main page-stack">
            <section className="hero-card community-hero community-hero--compact">
              <span className="eyebrow">{formatZodiacSign(currentProfile.zodiac_sign)}</span>
              <h1 className="page-title">Bugün senden ne istiyor?</h1>
              <p className="page-copy">
                {dailySummary?.short_summary || "Günlük yorum hazırlanıyor. Biraz sonra tekrar bak."}
              </p>
              <div className="hero-actions">
                <ButtonLink href="/gunluk-burcum">Yorumu aç</ButtonLink>
                <ButtonLink href={`/odalar/${currentProfile.zodiac_sign}`} variant="ghost">
                  Odaya git
                </ButtonLink>
              </div>
            </section>

            <Card className="page-stack">
              <SectionTitle title="Hızlı aksiyonlar" />
              <div className="inline-actions inline-actions--tight">
                <ButtonLink href="/topluluk" variant="ghost">
                  Topluluk
                </ButtonLink>
                <ButtonLink href="/analiz" variant="ghost">
                  Analiz
                </ButtonLink>
                <ButtonLink href="/profil/ayarlar" variant="ghost">
                  Profil
                </ButtonLink>
              </div>
            </Card>

            <Card className="page-stack">
              <SectionTitle title="Topluluktan" />
              {feedPage.posts.length === 0 ? (
                <EmptyState
                  icon="POST"
                  title="Henüz paylaşım yok."
                  description="İlk paylaşımı sen yap."
                  action={<ButtonLink href="/topluluk">Topluluğa git</ButtonLink>}
                />
              ) : (
                <div className="page-stack">
                  {feedPage.posts.slice(0, 2).map((post) => (
                    <PostCard key={post.id} post={post} isAuthenticated={Boolean(currentProfile)} />
                  ))}
                  <div className="inline-actions inline-actions--tight">
                    <ButtonLink href="/topluluk" variant="ghost">
                      Akışa geç
                    </ButtonLink>
                  </div>
                </div>
              )}
            </Card>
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
        <section className="hero-card community-hero">
          <span className="eyebrow">Astrova topluluğu</span>
          <h1 className="page-title">Burcunla başla</h1>
          <p className="page-copy">Günlük yorumunu gör ve topluluğa katıl.</p>
          <div className="hero-actions">
            <ButtonLink href="/giris">Giriş yap</ButtonLink>
            <ButtonLink href="/kayit-ol" variant="ghost">
              Kayıt ol
            </ButtonLink>
          </div>
        </section>
      )}
    </div>
  );
}

