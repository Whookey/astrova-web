import type { Metadata } from "next";
import Link from "next/link";
import { SectionTitle } from "@/components/ui/section-title";
import { getCompatibleSigns } from "@/lib/astrology/compatibility";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getZodiacRoomSummaries } from "@/lib/queries/astrology";
import { getCurrentUserProfile } from "@/lib/queries/profiles";

export const metadata: Metadata = {
  title: "Burç Odaları",
  robots: { index: false, follow: false },
};

export default async function RoomsPage() {
  const [rooms, currentProfile] = await Promise.all([
    getZodiacRoomSummaries(),
    getCurrentUserProfile(),
  ]);
  const roomCountBySign = new Map(rooms.map((room) => [room.sign, room.postCount ?? 0]));
  const compatibleSigns = currentProfile ? getCompatibleSigns(currentProfile.zodiac_sign) : [];
  const compatibleSignSet = new Set(compatibleSigns.map((entry) => entry.sign));

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Burç Odaları</span>
        <h1 className="page-title">Kendi burcunun odasına katıl</h1>
        <p className="page-copy">Bugün burcunda neler konuşuluyor, hızlıca göz at.</p>
      </header>

      {currentProfile ? (
        <section className="card page-stack">
          <SectionTitle title="Seninle Uyumlu Burçlar" copy="Uyum puanı yüksek odalara tek dokunuşla geçebilirsin." />
          <div className="settings-grid">
            {compatibleSigns.map((item) => (
              <Link key={item.sign} href={`/odalar/${item.sign}`} className="settings-item">
                <strong>{formatZodiacSign(item.sign)} Odası</strong>
                <span className="meta-chip">Uyum {item.score}%</span>
                <span className="muted">{item.reason}</span>
                <span className="tiny-copy">{roomCountBySign.get(item.sign) ?? 0} paylaşım</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <SectionTitle title="Tüm odalar" copy="İlgini çeken odaya girip konuşmalara katılabilirsin." />
      <div className="settings-grid">
        {rooms.map((room) => (
          <Link key={room.sign} href={`/odalar/${room.sign}`} className="settings-item">
            <strong>{room.name}</strong>
            {compatibleSignSet.has(room.sign) ? <span className="meta-chip">Seninle uyumlu</span> : null}
            <span className="muted">{room.description}</span>
            <span className="tiny-copy">{room.postCount ?? 0} paylaşım</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
