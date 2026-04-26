import type { Metadata } from "next";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { Card } from "@/components/ui/card";
import { ProfileEditForm } from "@/components/profile/profile-edit-form";
import { BlockedUsersCard } from "@/components/safety/blocked-users-card";
import { SectionTitle } from "@/components/ui/section-title";
import { formatProfileDetails } from "@/lib/profile/derived";
import { getBlockedUsersForViewer } from "@/lib/queries/safety";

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
        <h1 className="page-title">Astrova profilini düzenle</h1>
        <p className="page-copy">
          Yaptığın değişiklikler doğrudan Astrova profiline kaydedilir.
        </p>
      </header>

      <div className="settings-grid">
        <Card>
          <SectionTitle title="Profil bilgileri" />
          <div className="settings-list">
            <div className="settings-item">
              <strong>Kullanıcı kimliği</strong>
              <span className="muted">{profile.id}</span>
            </div>
            <div className="settings-item">
              <strong>Oluşturulma</strong>
              <span className="muted">{profile.created_at_label}</span>
            </div>
            <div className="settings-item">
              <strong>Burç</strong>
              <span className="muted">{profile.zodiac_sign}</span>
            </div>
            <div className="settings-item">
              <strong>Günlük seri</strong>
              <span className="muted">{profile.daily_streak ?? 0}</span>
            </div>
          </div>
        </Card>

        <Card>
          <SectionTitle title="Topluluk durumu" />
          <div className="settings-list">
            <div className="settings-item">
              <strong>Yıldız Seviyesi</strong>
              <span className="muted">{profile.star_level}</span>
            </div>
            <div className="settings-item">
              <strong>Toplam puan</strong>
              <span className="muted">{profile.xp_total}</span>
            </div>
            <div className="settings-item">
              <strong>Toplam Yıldız</strong>
              <span className="muted">
                {profile.total_stars ?? "Yıldız seviyesi henüz oluşmadı"}
              </span>
            </div>
            <div className="settings-item">
              <strong>Arkadaşlar</strong>
              <span className="muted">{profile.friend_count}</span>
            </div>
            <div className="settings-item">
              <strong>Rozet önizlemesi</strong>
              <span className="muted">
                {profile.badge_preview.length > 0
                  ? profile.badge_preview.map((badge) => badge.title).join(", ")
                  : "Henüz görünür rozet yok."}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <SectionTitle
          title="Engellenen kullanıcılar"
          copy="Buradaki liste gerçek engelleme kayıtlarından gelir."
        />
        <BlockedUsersCard users={blockedUsers} />
      </Card>

      <ProfileEditForm profile={profile} />
    </div>
  );
}
