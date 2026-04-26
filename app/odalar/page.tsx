import type { Metadata } from "next";
import Link from "next/link";
import { SectionTitle } from "@/components/ui/section-title";
import { getZodiacRoomSummaries } from "@/lib/queries/astrology";

export const metadata: Metadata = {
  title: "Burç Odaları",
};

export default async function RoomsPage() {
  const rooms = await getZodiacRoomSummaries();

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Burç Odaları</span>
        <h1 className="page-title">Kendi burcunun odasına katıl</h1>
        <p className="page-copy">Bugün burcunda neler konuşuluyor?</p>
      </header>

      <SectionTitle
        title="Tüm odalar"
        copy="Her oda gerçek gönderilere, gerçek kullanıcılara ve paylaşılan astroloji verisine bağlanır."
      />
      <div className="settings-grid">
        {rooms.map((room) => (
          <Link key={room.sign} href={`/odalar/${room.sign}`} className="settings-item">
            <strong>{room.name}</strong>
            <span className="muted">{room.description}</span>
            {room.todayPreview ? <span className="muted">{room.todayPreview}</span> : null}
            {room.postCount !== null ? <span className="tiny-copy">{room.postCount} paylaşım</span> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
