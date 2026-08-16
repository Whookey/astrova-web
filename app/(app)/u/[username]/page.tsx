import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicSiteUrl } from "@/lib/config/env";
import { PostAvatar } from "@/components/feed/post-avatar";
import { PostCard } from "@/components/feed/post-card";
import { FriendButton } from "@/components/profile/friend-button";
import { ProfileMoreMenu } from "@/components/profile/profile-more-menu";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatZodiacSign, profileInitials } from "@/lib/format/astrova";
import {
  getCurrentUserProfile,
  getFriendsForProfile,
  getPostsForProfile,
  getPublicProfileDetails,
} from "@/lib/queries/profiles";
import { formatProfileDetails } from "@/lib/profile/derived";

type PageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;
  const rawProfile = await getPublicProfileDetails(username);

  if (!rawProfile) {
    return {
      title: `@${username}`,
      robots: { index: false, follow: false },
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
    // Member profiles stay out of search: they are user data, not content we
    // want ranking. robots.txt also disallows /u/.
    robots: { index: false, follow: false },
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

export default async function PublicProfilePage({ params, searchParams }: PageProps) {
  const { username } = await params;
  const tabParam = (await searchParams).tab;

  const [currentProfile, rawProfile] = await Promise.all([
    getCurrentUserProfile(),
    getPublicProfileDetails(username),
  ]);
  const profile = rawProfile ? formatProfileDetails({ profile: rawProfile }) : null;

  if (!profile) {
    notFound();
  }

  const activeTab = tabParam === "friends" ? "friends" : "posts";
  const [posts, friends] = await Promise.all([
    getPostsForProfile(username),
    getFriendsForProfile(username, 24),
  ]);

  return (
    <div className="page-stack">
      <Card className="page-stack">
        <div className="profile-hero__top">
          <div className="profile-summary">
            {profile.avatar_url ? (
              <PostAvatar profile={profile} className="avatar avatar--large" zoomable />
            ) : (
              <div className="avatar avatar--large">{profileInitials(profile)}</div>
            )}
            <div className="profile-copy">
              <h1 className="page-title">
                {profile.display_name}
                {profile.is_official ? (
                  <span className="official-badge" title="Astrova resmi hesabı">
                    Resmi
                  </span>
                ) : null}
              </h1>
              <span className="profile-handle">@{profile.username}</span>
              <p className="profile-identity-line">
                {formatZodiacSign(profile.zodiac_sign)} · Seviye {profile.star_level}
                {profile.total_stars !== null ? ` · ${profile.total_stars} yıldız` : ""}
                {` · ${profile.friend_count} arkadaş`}
              </p>
              {profile.bio ? <p className="page-copy">{profile.bio}</p> : null}
            </div>
          </div>
          <div className="profile-hero__actions">
            {profile.is_viewer_owner ? (
              <ButtonLink href="/profil/ayarlar" variant="ghost">
                Profili Düzenle
              </ButtonLink>
            ) : (
              <>
                <ButtonLink href={`/mesajlar?hedef=${profile.id}`} variant="ghost">
                  Mesaj Gönder
                </ButtonLink>
                <FriendButton
                  username={profile.username}
                  isViewerOwner={profile.is_viewer_owner}
                  isAuthenticated={Boolean(currentProfile)}
                  initialStatus={profile.friendship_status}
                />
                <ProfileMoreMenu
                  username={profile.username}
                  profileId={profile.id}
                  isAuthenticated={Boolean(currentProfile)}
                />
              </>
            )}
          </div>
        </div>
      </Card>

      <Card className="page-stack">
        <nav className="tab-row" aria-label="Profil sekmeleri">
          <Link
            href={`/u/${profile.username}`}
            className="tab-link"
            data-active={activeTab === "posts"}
          >
            Paylaşımlar
          </Link>
          <Link
            href={`/u/${profile.username}?tab=friends`}
            className="tab-link"
            data-active={activeTab === "friends"}
          >
            Arkadaşlar
          </Link>
        </nav>

        {activeTab === "posts" ? (
          posts.length === 0 ? (
            <EmptyState
              icon="POST"
              title="Henüz paylaşım yok."
              description={
                profile.is_viewer_owner
                  ? "İlk paylaşımı sen yap."
                  : "Bu profilde henüz paylaşım yok."
              }
              action={
                profile.is_viewer_owner ? (
                  <ButtonLink href="/">Topluluğa Git</ButtonLink>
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
          )
        ) : friends.length === 0 ? (
          <EmptyState
            icon="FR"
            title="Henüz arkadaş yok."
            description="Yeni kişiler ekleyebilirsin."
            action={<ButtonLink href="/">Topluluğa Git</ButtonLink>}
          />
        ) : (
          <div className="sidebar-list">
            {friends.map((friend) => (
              <Link key={friend.id} href={`/u/${friend.username}`} className="sidebar-row">
                <PostAvatar profile={friend} className="avatar" />
                <div className="sidebar-row__copy">
                  <strong className="author-name">{friend.display_name}</strong>
                  <span className="author-handle">
                    @{friend.username} / {formatZodiacSign(friend.zodiac_sign)}
                  </span>
                </div>
                <span className="tiny-copy">Seviye {friend.star_level}</span>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}


