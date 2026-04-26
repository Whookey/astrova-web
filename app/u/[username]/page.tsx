/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicSiteUrl } from "@/lib/config/env";
import { PostCard } from "@/components/feed/post-card";
import { FriendButton } from "@/components/profile/friend-button";
import { BlockUserButton } from "@/components/safety/block-user-button";
import { ReportAction } from "@/components/safety/report-action";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionTitle } from "@/components/ui/section-title";
import { formatZodiacSign, profileInitials } from "@/lib/format/astrova";
import {
  getCurrentUserProfile,
  getPostsForProfile,
  getPublicProfileDetails,
} from "@/lib/queries/profiles";
import { formatProfileDetails } from "@/lib/profile/derived";

type PageProps = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;
  const rawProfile = await getPublicProfileDetails(username);

  if (!rawProfile) {
    return {
      title: `@${username}`,
    };
  }

  const profile = formatProfileDetails({ profile: rawProfile });
  const canonical = new URL(`/u/${profile.username}`, publicSiteUrl).toString();
  const description =
    profile.bio?.trim() ||
    `${profile.display_name} Astrova topluluğunda ${formatZodiacSign(profile.zodiac_sign)} burcuyla yer alıyor.`;

  return {
    title: `@${username}`,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title: `${profile.display_name} (@${profile.username})`,
      description,
      url: canonical,
      type: "profile",
    },
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
  const [currentProfile, rawProfile] = await Promise.all([
    getCurrentUserProfile(),
    getPublicProfileDetails(username),
  ]);
  const profile = rawProfile ? formatProfileDetails({ profile: rawProfile }) : null;

  if (!profile) {
    notFound();
  }

  const posts = await getPostsForProfile(username);

  return (
    <div className="page-stack">
      <section
        className={`hero-card profile-hero profile-hero--compact${profile.avatar_url ? " profile-hero--with-cover" : ""}`}
        style={
          profile.avatar_url
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(6, 7, 16, 0.18), rgba(6, 7, 16, 0.92)), url(${profile.avatar_url})`,
              }
            : undefined
        }
      >
        <div className="profile-hero__top">
          <div className="profile-summary">
            {profile.avatar_url ? (
              <img
                className="avatar avatar--large"
                src={profile.avatar_url}
                alt={`${profile.display_name} profil fotoğrafı`}
              />
            ) : (
              <div className="avatar avatar--large">{profileInitials(profile)}</div>
            )}
            <div className="profile-copy">
              <div className="inline-actions inline-actions--tight">
                <h1 className="page-title">{profile.display_name}</h1>
                <span className="pill">{formatZodiacSign(profile.zodiac_sign)}</span>
                <span className="pill">Yıldız Seviyesi {profile.star_level}</span>
              </div>
              <span className="profile-handle">@{profile.username}</span>
              <p className="page-copy">
                {profile.bio || "Bu kullanıcı henüz bir biyografi eklemedi."}
              </p>
            </div>
          </div>
          <div className="profile-hero__actions">
            {profile.is_viewer_owner ? (
              <ButtonLink href="/profil/ayarlar" variant="ghost">
                Profili Düzenle
              </ButtonLink>
            ) : (
              <>
                <FriendButton
                  username={profile.username}
                  isViewerOwner={profile.is_viewer_owner}
                  isAuthenticated={Boolean(currentProfile)}
                  initialStatus={profile.friendship_status}
                />
                <div className="inline-actions inline-actions--tight">
                  <ReportAction
                    targetType="profile"
                    targetId={profile.id}
                    isAuthenticated={Boolean(currentProfile)}
                    compact
                  />
                  {currentProfile ? <BlockUserButton username={profile.username} /> : null}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="profile-stats-row">
          <div className="profile-stat">
            <strong>{posts.length}</strong>
            <span>Gönderi</span>
          </div>
          <div className="profile-stat">
            <strong>{profile.friend_count}</strong>
            <span>Arkadaş</span>
          </div>
          <div className="profile-stat">
            <strong>{profile.star_level}</strong>
            <span>Yıldız Seviyesi</span>
          </div>
          <div className="profile-stat">
            <strong>{profile.total_stars ?? "Henüz oluşmadı"}</strong>
            <span>Toplam Yıldız</span>
          </div>
          <div className="profile-stat">
            <strong>{profile.badge_preview.length}</strong>
            <span>Rozetler</span>
          </div>
          <div className="profile-stat">
            <strong>{profile.created_at_label}</strong>
            <span>Katıldı</span>
          </div>
        </div>
        <p className="tiny-copy">
          Yıldız seviyeni yükseltmek için Astrova mobil uygulamasında oyna.
        </p>
      </section>

      <Card>
        <SectionTitle title="Gönderiler" copy="Topluluk paylaşımları profilin merkezinde yer alır." />
        {posts.length === 0 ? (
          <EmptyState
            icon="POST"
            title="Bu profilde henüz gönderi yok."
            description={
              profile.is_viewer_owner
                ? "İlk gönderini paylaşarak toplulukta görünmeye başla."
                : "Yeni bir gönderi paylaştığında burada görünecek."
            }
            action={
              profile.is_viewer_owner ? (
                <ButtonLink href="/topluluk#create-post">İlk gönderiyi paylaş</ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <div className="page-stack">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isAuthenticated={Boolean(currentProfile)}
              />
            ))}
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle
          title="Profil özeti"
          copy="Yıldız kimliğin ve topluluk görünürlüğün kısa bir bakışta burada."
        />
        <div className="meta-grid">
          <div className="meta-item">
            <strong>{profile.star_level}</strong>
            <p>Yıldız Seviyesi</p>
          </div>
          <div className="meta-item">
            <strong>{profile.total_stars ?? "Yıldız seviyesi henüz oluşmadı"}</strong>
            <p>Toplam Yıldız</p>
          </div>
          <div className="meta-item">
            <strong>{profile.friend_count}</strong>
            <p>Arkadaş</p>
          </div>
          <div className="meta-item">
            <strong>{profile.public_post_count}</strong>
            <p>Topluluk gönderisi</p>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title="Rozetler"
          copy="Yalnızca gerçek ilerleme verilerinden üretilen rozetler gösterilir."
        />
        {profile.badge_preview.length === 0 ? (
          <p className="muted">Bu kullanıcı için henüz görünür bir rozet yok.</p>
        ) : (
          <div className="settings-list">
            {profile.badge_preview.map((badge) => (
              <div key={badge.id} className="settings-item">
                <strong>{badge.title}</strong>
                <span className="muted">{badge.description}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
