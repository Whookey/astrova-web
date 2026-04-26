import Link from "next/link";
import { PostAvatar } from "@/components/feed/post-avatar";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/section-title";
import type { AstroPost, AstroProfile, ZodiacRoomSummary } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";

function activeSignsFromPosts(posts: AstroPost[]) {
  const counts = new Map<string, number>();

  for (const post of posts) {
    const sign = post.room_zodiac_sign ?? post.author?.zodiac_sign;
    if (!sign) {
      continue;
    }

    counts.set(sign, (counts.get(sign) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 4);
}

export function CommunitySidebar({
  currentProfile,
  feedPosts,
  rooms,
  suggestedProfiles,
  showCurrentProfileCard = true,
  showRoomsForAuthenticated = false,
}: Readonly<{
  currentProfile: AstroProfile | null;
  feedPosts: AstroPost[];
  rooms: ZodiacRoomSummary[];
  suggestedProfiles: AstroProfile[];
  showCurrentProfileCard?: boolean;
  showRoomsForAuthenticated?: boolean;
}>) {
  const activeSigns = activeSignsFromPosts(feedPosts);
  const visibleProfiles = suggestedProfiles.slice(0, currentProfile ? 4 : 5);

  return (
    <aside className="community-sidebar page-stack" aria-label="Topluluktan öne çıkanlar">
      {currentProfile && showCurrentProfileCard ? (
        <Card>
          <SectionTitle
            title="Senin alanın"
            copy="Profilin ve arkadaşların burada seninle kalır."
          />
          <div className="mini-profile">
            <div className="profile-summary">
              <PostAvatar profile={currentProfile} className="avatar avatar--large" />
              <div className="profile-copy">
                <strong className="profile-name">{currentProfile.display_name}</strong>
                <Link className="profile-handle" href={`/u/${currentProfile.username}`}>
                  @{currentProfile.username}
                </Link>
              </div>
            </div>
            <div className="meta-row">
              <span className="meta-chip">{formatZodiacSign(currentProfile.zodiac_sign)}</span>
              <span className="meta-chip">Seviye {currentProfile.star_level}</span>
              <span className="meta-chip">Arkadaş {currentProfile.friend_count}</span>
            </div>
            <ButtonLink href="/profil/ayarlar" variant="ghost">
              Profili düzenle
            </ButtonLink>
          </div>
        </Card>
      ) : null}

      <Card>
        <SectionTitle
          title={currentProfile ? "Arkadaş önerileri" : "Topluluktan öne çıkanlar"}
          copy="Burada tanıyabileceğin kişiler görünür."
        />
        {visibleProfiles.length === 0 ? (
          <p className="muted">Şu an öneri görünmüyor.</p>
        ) : (
          <div className="sidebar-list">
            {visibleProfiles.map((profile) => (
              <Link key={profile.id} href={`/u/${profile.username}`} className="sidebar-row">
                <PostAvatar profile={profile} className="avatar" />
                <div className="sidebar-row__copy">
                  <strong className="author-name">{profile.display_name}</strong>
                  <span className="author-handle">
                    @{profile.username} / {formatZodiacSign(profile.zodiac_sign)}
                  </span>
                </div>
                <span className="tiny-copy">Seviye {profile.star_level}</span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {!currentProfile || showRoomsForAuthenticated ? (
        <Card>
          <SectionTitle
            title="Burç Odaları"
            copy="Bugün hangi odada neler konuşuluyor, hızlıca bak."
          />
          <div className="page-stack">
            {rooms.slice(0, 4).map((room) => (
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

      {currentProfile && !showRoomsForAuthenticated ? (
        <Card>
          <SectionTitle
            title="Odalar hareketleniyor"
            copy="Akışta öne çıkan burç odaları."
          />
          {activeSigns.length === 0 ? (
            <p className="muted">Akış hareketlendikçe aktif odalar burada görünür.</p>
          ) : (
            <div className="page-stack">
              {activeSigns.map(([sign, count]) => (
                <Link key={sign} href={`/odalar/${sign}`} className="sidebar-sign">
                  <strong>{formatZodiacSign(sign)}</strong>
                  <span className="tiny-copy">{count} görünür paylaşım</span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      ) : null}
    </aside>
  );
}
