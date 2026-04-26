import type { Metadata } from "next";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { Card } from "@/components/ui/card";
import { ProfileEditForm } from "@/components/profile/profile-edit-form";
import { BlockedUsersCard } from "@/components/safety/blocked-users-card";
import { SectionTitle } from "@/components/ui/section-title";
import { formatProfileDetails } from "@/lib/profile/derived";
import { getBlockedUsersForViewer } from "@/lib/queries/safety";
import { formatZodiacSign } from "@/lib/format/astrova";

export const metadata: Metadata = {
  title: "Profil Ayarları",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ProfileSettingsPage() {
  const [rawProfile, blockedUsers] = await Promise.all([
    requireCurrentUserProfile("/profil/ayarlar"),
    getBlockedUsersForViewer(),
  ]);
  const profile = formatProfileDetails({ profile: rawProfile });

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Profil Ayarları</span>
        <h1 className="page-title">Profilini düzenle</h1>
        <p className="page-copy">Görünür bilgilerini buradan güncelleyebilirsin.</p>
      </header>

      <Card className="page-stack">
        <SectionTitle title="Hesap özeti" />
        <div className="meta-row">
          <span className="meta-chip">{formatZodiacSign(profile.zodiac_sign)}</span>
          <span className="meta-chip">Seviye {profile.star_level}</span>
          <span className="meta-chip">{profile.total_stars ?? 0} yıldız</span>
          <span className="meta-chip">{profile.friend_count} arkadaş</span>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title="Engellenen kullanıcılar"
          copy="Engellediğin kişiler burada görünür."
        />
        <BlockedUsersCard users={blockedUsers} />
      </Card>

      <ProfileEditForm profile={profile} />
    </div>
  );
}
