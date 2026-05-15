import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { zodiacSigns } from "@/lib/domain/astrova";

export const metadata: Metadata = { title: "Burç Odaları" };
export const dynamic = "force-dynamic";

const zodiacNames: Record<string, string> = {
  aries: "Koç", taurus: "Boğa", gemini: "İkizler", cancer: "Yengeç",
  leo: "Aslan", virgo: "Başak", libra: "Terazi", scorpio: "Akrep",
  sagittarius: "Yay", capricorn: "Oğlak", aquarius: "Kova", pisces: "Balık",
};

const zodiacEmoji: Record<string, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋",
  leo: "♌", virgo: "♍", libra: "♎", scorpio: "♏",
  sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
};

async function getRoomStats() {
  const db = createAdminSupabaseClient();
  if (!db) return [];

  const results = await Promise.all(
    zodiacSigns.map(async (sign) => {
      const [
        { count: total },
        { count: last24h },
        { count: last7d },
      ] = await Promise.all([
        db.from("posts").select("id", { count: "exact", head: true })
          .eq("room_zodiac_sign", sign).eq("is_deleted", false),
        db.from("posts").select("id", { count: "exact", head: true })
          .eq("room_zodiac_sign", sign).eq("is_deleted", false)
          .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
        db.from("posts").select("id", { count: "exact", head: true })
          .eq("room_zodiac_sign", sign).eq("is_deleted", false)
          .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
      ]);

      return {
        sign,
        total: total ?? 0,
        last24h: last24h ?? 0,
        last7d: last7d ?? 0,
      };
    }),
  );

  return results.sort((a, b) => b.total - a.total);
}

export default async function AdminRoomsPage() {
  await requireAdminAccess("moderator");
  const rooms = await getRoomStats();

  const maxTotal = Math.max(...rooms.map((r) => r.total), 1);

  return (
    <div className="admin-page">
      <div className="admin-topbar">
        <span className="admin-topbar__title">Burç Odaları Yönetimi</span>
      </div>

      <div style={{ padding: "28px" }}>
        <div className="admin-page__header">
          <h1 className="admin-page__title">Burç Odaları</h1>
          <p className="admin-page__sub">
            Her burç odasının aktivitesini izleyin ve yönetin
          </p>
        </div>

        {/* Summary stats */}
        <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
          <div className="admin-stat-card">
            <div className="admin-stat-card__label">Toplam Oda</div>
            <div className="admin-stat-card__value">{rooms.length}</div>
            <div className="admin-stat-card__sub">burç odası</div>
          </div>
          <div className="admin-stat-card admin-stat-card--purple">
            <div className="admin-stat-card__label">Toplam Gönderi</div>
            <div className="admin-stat-card__value">
              {rooms.reduce((a, r) => a + r.total, 0).toLocaleString("tr-TR")}
            </div>
            <div className="admin-stat-card__sub">tüm odalarda</div>
          </div>
          <div className="admin-stat-card admin-stat-card--success">
            <div className="admin-stat-card__label">Son 24 Saat</div>
            <div className="admin-stat-card__value">
              {rooms.reduce((a, r) => a + r.last24h, 0).toLocaleString("tr-TR")}
            </div>
            <div className="admin-stat-card__sub">yeni gönderi</div>
          </div>
          <div className="admin-stat-card admin-stat-card--gold">
            <div className="admin-stat-card__label">Son 7 Gün</div>
            <div className="admin-stat-card__value">
              {rooms.reduce((a, r) => a + r.last7d, 0).toLocaleString("tr-TR")}
            </div>
            <div className="admin-stat-card__sub">yeni gönderi</div>
          </div>
        </div>

        {/* Room table */}
        <div className="admin-panel">
          <div className="admin-panel__header">
            <span className="admin-panel__title">Oda Aktivitesi</span>
          </div>
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Oda</th>
                  <th>Aktivite (görsel)</th>
                  <th style={{ textAlign: "right" }}>Toplam</th>
                  <th style={{ textAlign: "right" }}>Son 24s</th>
                  <th style={{ textAlign: "right" }}>Son 7g</th>
                  <th style={{ textAlign: "right" }}>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((room, i) => (
                  <tr key={room.sign}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 20 }}>{zodiacEmoji[room.sign]}</span>
                        <div>
                          <div style={{ fontWeight: 600, color: "var(--text)" }}>
                            {zodiacNames[room.sign] ?? room.sign}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--text-soft)" }}>
                            #{i + 1} en aktif
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ minWidth: 120 }}>
                      <div
                        style={{
                          background: "rgba(206,196,255,0.06)",
                          borderRadius: 99,
                          height: 6,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${(room.total / maxTotal) * 100}%`,
                            height: "100%",
                            background:
                              "linear-gradient(90deg, var(--purple) 0%, var(--purple-soft) 100%)",
                            borderRadius: 99,
                          }}
                        />
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <strong>{room.total.toLocaleString("tr-TR")}</strong>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {room.last24h > 0 ? (
                        <span className="admin-badge admin-badge--success">
                          +{room.last24h}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-soft)" }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {room.last7d.toLocaleString("tr-TR")}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <a
                        href={`/odalar/${room.sign}`}
                        target="_blank"
                        rel="noreferrer"
                        className="admin-btn admin-btn--ghost admin-btn--xs"
                      >
                        Odaya Git
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
