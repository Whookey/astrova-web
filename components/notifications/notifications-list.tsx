"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AstroNotification } from "@/lib/domain/astrova";
import { formatRelativeDate } from "@/lib/format/date";
import { formatNotificationBody, formatNotificationKind } from "@/lib/format/astrova";

function hrefForNotification(notification: AstroNotification) {
  if (notification.kind === "follow" && notification.actor?.username) {
    return `/u/${notification.actor.username}`;
  }

  if (
    ["like", "comment", "reply"].includes(notification.kind) &&
    notification.target_type === "post" &&
    notification.target_id
  ) {
    return `/p/${notification.target_id}`;
  }

  return null;
}

export function NotificationsList({
  notifications,
  unreadCount,
}: Readonly<{
  notifications: AstroNotification[];
  unreadCount: number;
}>) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markRead(notificationId?: string) {
    const response = await fetch("/api/notifications/read", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(notificationId ? { notificationId } : {}),
    });

    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      throw new Error(payload.error ?? "Bildirimler güncellenemedi.");
    }
  }

  return (
    <div className="page-stack">
      <div className="section-row">
        <div className="page-stack">
          <strong className="author-name">Okunmamış bildirimler</strong>
          <span className="muted">
            {unreadCount > 0 ? `${unreadCount} okunmamış bildirim` : "Tüm bildirimleri okudun."}
          </span>
        </div>
        <button
          className="button--muted"
          type="button"
          disabled={markingAll || unreadCount === 0}
          onClick={async () => {
            setMarkingAll(true);
            setError(null);
            try {
              await markRead();
              router.refresh();
            } catch (submitError) {
              setError(
                submitError instanceof Error
                  ? submitError.message
                  : "Bildirimler güncellenemedi.",
              );
            } finally {
              setMarkingAll(false);
            }
          }}
        >
          {markingAll ? "Kaydediliyor..." : "Tümünü okundu işaretle"}
        </button>
      </div>

      {notifications.map((notification) => {
        const href = hrefForNotification(notification);
        const unread = notification.read_at === null;

        return (
          <div key={notification.id} className={`card notification-card${unread ? " notification-card--unread" : ""}`}>
            <div className="page-stack">
              <div className="post-header">
                <div className="page-stack">
                  <strong className="author-name">
                    {notification.actor?.display_name ?? "Astrova"}
                  </strong>
                  <span className="author-handle">
                    @{notification.actor?.username ?? "system"}
                  </span>
                </div>
                <span className="pill">{formatRelativeDate(notification.created_at)}</span>
              </div>
              <p className="post-body">{formatNotificationBody(notification)}</p>
              <div className="meta-row">
                <span className="meta-chip">{formatNotificationKind(notification.kind)}</span>
                <span className="meta-chip">{unread ? "Okunmadı" : "Okundu"}</span>
              </div>
              <div className="inline-actions">
                {href ? (
                  <Link
                    className="button--ghost"
                    href={href}
                    onClick={async () => {
                      if (unread) {
                        try {
                          await markRead(notification.id);
                        } catch {
                          return;
                        }
                      }
                    }}
                  >
                    Aç
                  </Link>
                ) : (
                  <button className="button--muted" type="button" disabled>
                    Yalnızca mobilde açılır
                  </button>
                )}
                {unread ? (
                  <button
                    className="button--muted"
                    type="button"
                    disabled={busyId === notification.id}
                    onClick={async () => {
                      setBusyId(notification.id);
                      setError(null);
                      try {
                        await markRead(notification.id);
                        router.refresh();
                      } catch (submitError) {
                        setError(
                          submitError instanceof Error
                            ? submitError.message
                            : "Bildirimler güncellenemedi.",
                        );
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  >
                    {busyId === notification.id ? "Kaydediliyor..." : "Okundu işaretle"}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}

      {error ? <p className="message--error">{error}</p> : null}
    </div>
  );
}
