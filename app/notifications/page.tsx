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
  const { signedIn, unreadCount, notifications } = await getCurrentUserNotifications();

  if (!signedIn || notifications.length === 0) {
    return (
      <div className="page-stack">
        <header className="page-header">
          <span className="eyebrow">Bildirimler</span>
          <h1 className="page-title">Bildirimlerin</h1>
          <p className="page-copy">
            Beğeni, yorum, arkadaşlık ve rozet hareketlerin burada görünür.
          </p>
        </header>
        <EmptyState
          icon="AL"
          title="Henüz bildirimin yok."
          description="Yeni hareketler olduğunda burada görünecek."
        />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Bildirimler</span>
        <h1 className="page-title">Bildirimlerin</h1>
        <p className="page-copy">
          Topluluktaki önemli hareketler burada toplanır.
        </p>
      </header>
      <NotificationsList notifications={notifications} unreadCount={unreadCount} />
    </div>
  );
}
