import Link from "next/link";
import { PostAvatar } from "@/components/feed/post-avatar";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/section-title";
import type { AstroPost, AstroProfile, ZodiacRoomSummary } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";

export function CommunitySidebar({
  currentProfile,
  rooms,
  suggestedProfiles,
  showCurrentProfileCard = true,
}: Readonly<{
  currentProfile: AstroProfile | null;
  feedPosts: AstroPost[];
  rooms: ZodiacRoomSummary[];
  suggestedProfiles: AstroProfile[];
  showCurrentProfileCard?: boolean;
  showRoomsForAuthenticated?: boolean;
}>) {
  const visibleProfiles = suggestedProfiles.slice(0, currentProfile ? 3 : 4);

  return (
    <aside className="community-sidebar page-stack" aria-label="Topluluktan öne çıkanlar">
      {currentProfile && showCurrentProfileCard ? (
        <Card>
          <div className="mini-profile mini-profile--compact">
            <div className="profile-summary">
              <PostAvatar profile={currentProfile} className="avatar avatar--large" />
              <div className="profile-copy">
                <strong className="profile-name">{currentProfile.display_name}</strong>
                <Link className="profile-handle" href={`/u/${currentProfile.username}`}>
                  @{currentProfile.username}
                </Link>
                <span className="tiny-copy">
                  {formatZodiacSign(currentProfile.zodiac_sign)} · Seviye {currentProfile.star_level}
                </span>
              </div>
            </div>
            <ButtonLink href="/profil/ayarlar" variant="ghost">
              Profili düzenle
            </ButtonLink>
          </div>
        </Card>
      ) : null}

      <Card>
        <SectionTitle title={currentProfile ? "Kişiler" : "Topluluktan"} />
        {visibleProfiles.length === 0 ? (
          <p className="muted">Şu an öneri yok.</p>
        ) : (
          <div className="sidebar-list">
            {visibleProfiles.map((profile) => (
              <Link key={profile.id} href={`/u/${profile.username}`} className="sidebar-row sidebar-row--compact">
                <PostAvatar profile={profile} className="avatar" />
                <div className="sidebar-row__copy">
                  <strong className="author-name">{profile.display_name}</strong>
                  <span className="author-handle">@{profile.username}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {!currentProfile ? (
        <Card>
          <SectionTitle title="Burç odaları" />
          <div className="page-stack">
            {rooms.slice(0, 3).map((room) => (
              <Link key={room.sign} href={`/odalar/${room.sign}`} className="sidebar-sign">
                <strong>{room.name}</strong>
                <span className="tiny-copy">
                  {room.postCount !== null ? `${room.postCount} paylaşım` : room.description}
                </span>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}
    </aside>
  );
}

