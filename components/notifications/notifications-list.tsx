"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AstroNotification } from "@/lib/domain/astrova";
import { formatRelativeDate } from "@/lib/format/date";
import { formatNotificationBody, formatNotificationKind } from "@/lib/format/astrova";

function hrefForNotification(notification: AstroNotification) {
  if (["follow", "friend_request", "friend_accept"].includes(notification.kind) && notification.actor?.username) {
    return `/u/${notification.actor.username}`;
  }

  if (
    ["like", "post_like", "comment", "post_comment", "reply", "mention"].includes(notification.kind) &&
    notification.target_type === "post" &&
    notification.target_id
  ) {
    return `/p/${notification.target_id}`;
  }

  if (notification.kind === "analysis_ready") {
    return "/analiz";
  }

  if (notification.kind === "message_request" && notification.target_id) {
    return `/mesajlar/${notification.target_id}`;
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

    const payload = (await response.json()) as {
      success?: boolean;
      error?: { message?: string } | string;
    };
    const messageFromApi = typeof payload.error === "string" ? payload.error : payload.error?.message;
    if (!response.ok) {
      throw new Error(messageFromApi ?? "Bildirimler güncellenemedi.");
    }
  }

  return (
    <div className="page-stack">
      <div className="section-row">
        <div className="page-stack">
          <strong className="author-name">Bildirimler</strong>
          <span className="muted">
            {unreadCount > 0 ? `${unreadCount} yeni bildirim var.` : "Şimdilik yeni bildirim yok."}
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
              setError(submitError instanceof Error ? submitError.message : "Bildirimler güncellenemedi.");
            } finally {
              setMarkingAll(false);
            }
          }}
        >
          {markingAll ? "Kaydediliyor..." : "Tümünü okundu yap"}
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
                  <strong className="author-name">{notification.actor?.display_name ?? "Astrova"}</strong>
                  <span className="author-handle">@{notification.actor?.username ?? "astrova"}</span>
                </div>
                <span className="pill">{formatRelativeDate(notification.created_at)}</span>
              </div>
              <p className="post-body">{formatNotificationBody(notification)}</p>
              <div className="meta-row">
                <span className="meta-chip">{formatNotificationKind(notification.kind)}</span>
                <span className="meta-chip">{unread ? "Yeni" : "Okundu"}</span>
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
                  <span className="tiny-copy">Bu bildirim burada açılamıyor.</span>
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
                          submitError instanceof Error ? submitError.message : "Bildirimler güncellenemedi.",
                        );
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  >
                    {busyId === notification.id ? "Kaydediliyor..." : "Okundu yap"}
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
