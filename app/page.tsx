import type { Metadata } from "next";
import Link from "next/link";
import { CreatePostForm } from "@/components/feed/create-post-form";
import { FeedTimeline } from "@/components/feed/feed-timeline";
import { PostAvatar } from "@/components/feed/post-avatar";
import { CommunitySidebar } from "@/components/layout/community-sidebar";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionTitle } from "@/components/ui/section-title";
import { publicEnvAvailable } from "@/lib/config/env";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getDailyHoroscopeSummary, getZodiacRoomSummaries } from "@/lib/queries/astrology";
import { getFeedPage } from "@/lib/queries/community";
import { getCurrentUserProfile, getDiscoverProfiles } from "@/lib/queries/profiles";

export const metadata: Metadata = {
  title: "Ana Sayfa",
  description:
    "Burcunla başla, yıldızını yükselt. Astrova'da günlük yorumunu gör, odalara katıl ve gerçek topluluğa bağlan.",
};

function ProfileCard({
  username,
  displayName,
  zodiacSign,
  starLevel,
  friendCount,
  avatarUrl,
}: Readonly<{
  username: string;
  displayName: string;
  zodiacSign: string;
  starLevel: number;
  friendCount: number;
  avatarUrl: string | null;
}>) {
  return (
    <Card className="page-stack">
      <SectionTitle
        title="Profil"
        copy="Profilin, yıldız seviyen ve arkadaşlık durumların burada görünür."
      />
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
            friend_count: friendCount,
            total_stars: null,
            star_level: starLevel,
          }}
          className="avatar avatar--large"
        />
        <div className="profile-copy">
          <strong className="profile-name">{displayName}</strong>
          <Link className="profile-handle" href={`/u/${username}`}>
            @{username}
          </Link>
        </div>
      </div>
      <div className="meta-row">
        <span className="meta-chip">{formatZodiacSign(zodiacSign)}</span>
        <span className="meta-chip">Yıldız Seviyesi {starLevel}</span>
        <span className="meta-chip">Arkadaş {friendCount}</span>
      </div>
      <ButtonLink href="/profil/ayarlar" variant="ghost">
        Profili düzenle
      </ButtonLink>
    </Card>
  );
}

export default async function HomePage() {
  const [currentProfile, feedPage, suggestedProfiles, rooms] = publicEnvAvailable
    ? await Promise.all([
        getCurrentUserProfile(),
        getFeedPage(),
        getDiscoverProfiles(),
        getZodiacRoomSummaries(),
      ])
    : [null, { posts: [], hasMore: false, nextOffset: 0 }, [], []];
  const dailySummary = currentProfile
    ? await getDailyHoroscopeSummary(currentProfile.zodiac_sign)
    : null;

  return (
    <div className="page-stack">
      {currentProfile ? (
        <div className="hero-grid">
          <section className="hero-card community-hero community-hero--compact">
            <span className="eyebrow">Günlük burcun hazır</span>
            <h1 className="page-title">
              {dailySummary
                ? `Bugünkü ${formatZodiacSign(currentProfile.zodiac_sign)} yorumunu oku`
                : "Günlük burcun hazır"}
            </h1>
            <p className="page-copy">
              {dailySummary?.short_summary ||
                "Bugünün enerjisini oku, yorumunu keşfet ve toplulukla paylaş."}
            </p>
            <div className="hero-actions">
              <ButtonLink href="/gunluk-burcum">Günlük Burcumu Gör</ButtonLink>
              <ButtonLink href="/odalar" variant="ghost">
                Burç Odaları
              </ButtonLink>
              <ButtonLink href="/analiz" variant="ghost">
                Detaylı Analiz
              </ButtonLink>
            </div>
          </section>

          <ProfileCard
            username={currentProfile.username}
            displayName={currentProfile.display_name}
            zodiacSign={currentProfile.zodiac_sign}
            starLevel={currentProfile.star_level}
            friendCount={currentProfile.friend_count}
            avatarUrl={currentProfile.avatar_url}
          />
        </div>
      ) : (
        <section className="hero-card community-hero">
          <span className="eyebrow">Astrova topluluğu</span>
          <h1 className="page-title">Burcunla başla, yıldızını yükselt.</h1>
          <p className="page-copy">
            Tek hesapla web ve mobilde aynı profil, aynı arkadaşlar, aynı gönderiler ve
            aynı astroloji deneyimi seni bekliyor.
          </p>
          <div className="hero-actions">
            <ButtonLink href="/giris">Giriş Yap</ButtonLink>
            <ButtonLink href="/kayit-ol" variant="ghost">
              Kayıt Ol
            </ButtonLink>
          </div>
        </section>
      )}

      <div className="community-layout">
        <div className="page-stack">
          {!publicEnvAvailable ? (
            <EmptyState
              icon="ENV"
              title="Topluluk bağlantısı henüz hazır değil."
              description="Gerçek topluluk akışlarını açmak için gerekli Supabase istemci ayarları eksik."
              action={<ButtonLink href="/kayit-ol">Kayıt ol</ButtonLink>}
            />
          ) : (
            <>
              {currentProfile ? <CreatePostForm currentProfile={currentProfile} /> : null}

              {!currentProfile ? (
                <section className="card page-stack public-preview-card">
                  <SectionTitle
                    title="Topluluktan öne çıkanlar"
                    copy="Açık gönderiler gerçek verilerden yüklenir. Katıldığında beğeni, yorum ve arkadaşlık hareketlerin aynı hesabında görünür."
                  />
                </section>
              ) : null}

              <div className="page-stack">
                <SectionTitle
                  title={currentProfile ? "Topluluk" : "Herkese açık paylaşımlar"}
                  copy={
                    currentProfile
                      ? "Günlük yorumun ve gerçek topluluk akışın aynı sayfada."
                      : "Gizlilik kurallarına uygun gerçek topluluk gönderileri burada görünür."
                  }
                />
                <FeedTimeline
                  key={`${feedPage.nextOffset}-${feedPage.posts[0]?.id ?? "empty"}`}
                  initialPage={feedPage}
                  isAuthenticated={Boolean(currentProfile)}
                />
              </div>
            </>
          )}
        </div>

        <CommunitySidebar
          currentProfile={currentProfile}
          feedPosts={feedPage.posts}
          rooms={rooms}
          suggestedProfiles={suggestedProfiles}
          showCurrentProfileCard={false}
          showRoomsForAuthenticated={Boolean(currentProfile)}
        />
      </div>
    </div>
  );
}
