"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AstroNotification } from "@/lib/domain/astrova";
import { formatRelativeDate } from "@/lib/format/date";
import { formatNotificationBody } from "@/lib/format/astrova";

type NotificationsPayload = {
  signedIn: boolean;
  unreadCount: number;
  notifications: AstroNotification[];
};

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

export function NotificationsPopover() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<NotificationsPayload | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    if (open) {
      window.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("keydown", handleEscape);
    }

    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  async function loadNotifications(limit = 8) {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/notifications?limit=${limit}`, { cache: "no-store" });
      const result = (await response.json()) as {
        success?: boolean;
        data?: NotificationsPayload | null;
        error?: { message?: string } | string;
      };

      const messageFromApi = typeof result.error === "string" ? result.error : result.error?.message;
      if (!response.ok || !result.data) {
        throw new Error(messageFromApi ?? "Bildirimler yüklenemedi.");
      }

      setPayload(result.data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Bildirimler yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function preloadUnread() {
      try {
        const response = await fetch("/api/notifications?limit=1", { cache: "no-store" });
        const result = (await response.json()) as {
          success?: boolean;
          data?: NotificationsPayload | null;
        };
        if (!cancelled && response.ok && result.data) {
          setPayload(result.data);
        }
      } catch {
        // Dropdown açılınca tekrar denenecek.
      }
    }

    void preloadUnread();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);

    if (nextOpen && !loading) {
      await loadNotifications(8);
    }
  }

  const unreadCount = payload?.unreadCount ?? 0;

  return (
    <div className="header-menu" ref={rootRef}>
      <button
        type="button"
        className="header-icon-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Bildirimler"
        onClick={handleToggle}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 ? <span className="header-icon-dot" /> : null}
      </button>
      {open ? (
        <div className="header-dropdown header-dropdown--wide" role="menu" aria-label="Bildirimler">
          <div className="header-dropdown__title-row">
            <strong>Bildirimler</strong>
            <Link href="/bildirimler" className="tiny-copy" onClick={() => setOpen(false)}>
              Tümünü gör
            </Link>
          </div>

          {loading ? <p className="muted">Yükleniyor...</p> : null}
          {error ? <p className="message--error">{error}</p> : null}

          {!loading && !error && payload?.notifications.length === 0 ? (
            <p className="muted">Henüz bildirimin yok.</p>
          ) : null}

          {!loading && !error && payload?.notifications.length ? (
            <div className="header-notification-list">
              {payload.notifications.map((notification) => {
                const href = hrefForNotification(notification) ?? "/bildirimler";
                const unread = notification.read_at === null;
                const actorName = notification.actor?.display_name ?? "Astrova";

                return (
                  <Link
                    key={notification.id}
                    href={href}
                    className="header-notification-row"
                    onClick={() => setOpen(false)}
                  >
                    <div className="header-notification-row__top">
                      <strong>{actorName}</strong>
                      {unread ? <span className="header-unread-dot" aria-label="Okunmadı" /> : null}
                    </div>
                    <p className="tiny-copy">{formatNotificationBody(notification)}</p>
                    <span className="tiny-copy">{formatRelativeDate(notification.created_at)}</span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
