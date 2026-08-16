import type { Metadata } from "next";
import { requireAdminAccess } from "@/lib/admin/guards";
import { SocialManager } from "@/components/admin/social-manager";
import { getQueueStats, listRecentPosts } from "@/lib/social/queue";
import {
  instagramEnabled,
  redditEnabled,
  socialAutoApprove,
  socialPublishingEnabled,
  socialWebhookEnabled,
  telegramEnabled,
  videoRenderEnabled,
  xEnabled,
} from "@/lib/config/env";

export const metadata: Metadata = {
  title: "Sosyal Dağıtım",
  robots: { index: false, follow: false },
};

const channels = [
  { key: "x", label: "X / Twitter", enabled: () => xEnabled },
  { key: "instagram", label: "Instagram", enabled: () => instagramEnabled },
  { key: "reddit", label: "Reddit", enabled: () => redditEnabled },
  { key: "telegram", label: "Telegram", enabled: () => telegramEnabled },
  { key: "webhook", label: "Webhook", enabled: () => socialWebhookEnabled },
  { key: "video", label: "Reels video render", enabled: () => videoRenderEnabled },
];

export default async function AdminSocialPage() {
  await requireAdminAccess("admin");

  const [posts, stats] = await Promise.all([listRecentPosts(80), getQueueStats()]);

  return (
    <div className="admin-stack">
      <header className="admin-page-head">
        <h1 className="admin-title">Sosyal Dağıtım</h1>
        <p className="admin-muted">
          Günlük burç içeriklerinden otomatik üretilen sosyal gönderiler. Planlayıcı her gece
          çalışır; yayın kuyruğu 15 dakikada bir işlenir.
        </p>
      </header>

      <section className="admin-card">
        <h2 className="admin-card__title">Sistem durumu</h2>
        <div className="admin-status-grid">
          <div className="admin-status">
            <span className="admin-muted">Yayın</span>
            <strong>{socialPublishingEnabled ? "Açık" : "Kapalı"}</strong>
          </div>
          <div className="admin-status">
            <span className="admin-muted">Mod</span>
            <strong>{socialAutoApprove ? "Otomatik" : "Onay bekler"}</strong>
          </div>
          {channels.map((channel) => (
            <div key={channel.key} className="admin-status">
              <span className="admin-muted">{channel.label}</span>
              <strong>{channel.enabled() ? "Bağlı" : "Yok"}</strong>
            </div>
          ))}
        </div>

        {stats ? (
          <p className="admin-muted" style={{ marginTop: 12 }}>
            Taslak {stats.draft} · Onaylı {stats.approved} · Yayınlanan {stats.published} · Hatalı{" "}
            {stats.failed}
          </p>
        ) : null}
      </section>

      <SocialManager initialPosts={posts} />
    </div>
  );
}
