import type { Metadata } from "next";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { EmptyState } from "@/components/ui/empty-state";
import { NotificationsList } from "@/components/notifications/notifications-list";
import { getCurrentUserNotifications } from "@/lib/queries/notifications";

export const metadata: Metadata = {
  title: "Bildirimler",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function NotificationsPage() {
  await requireCurrentUserProfile("/bildirimler");
  let signedIn = false;
  let unreadCount = 0;
  let notifications: Awaited<ReturnType<typeof getCurrentUserNotifications>>["notifications"] = [];
  let loadError = false;

  try {
    const result = await getCurrentUserNotifications();
    signedIn = result.signedIn;
    unreadCount = result.unreadCount;
    notifications = result.notifications;
  } catch {
    loadError = true;
  }

  if (loadError) {
    return (
      <div className="page-stack">
        <header className="page-header">
          <span className="eyebrow">Bildirimler</span>
          <h1 className="page-title">Bildirimlerin</h1>
        </header>
        <EmptyState icon="AL" title="Bildirimler yüklenemedi." description="Birazdan tekrar deneyebilirsin." />
      </div>
    );
  }

  if (!signedIn || notifications.length === 0) {
    return (
      <div className="page-stack">
        <header className="page-header">
          <span className="eyebrow">Bildirimler</span>
          <h1 className="page-title">Bildirimlerin</h1>
          <p className="page-copy">Beğeni, yorum ve arkadaşlık hareketleri burada görünür.</p>
        </header>
        <EmptyState icon="AL" title="Henüz bildirimin yok." description="Yeni hareketler olduğunda burada görünecek." />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Bildirimler</span>
        <h1 className="page-title">Bildirimlerin</h1>
        <p className="page-copy">Topluluktaki önemli hareketler burada toplanır.</p>
      </header>
      <NotificationsList notifications={notifications} unreadCount={unreadCount} />
    </div>
  );
}
