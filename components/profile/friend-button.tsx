"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AstroProfileDetails } from "@/lib/domain/astrova";

type FriendButtonProps = {
  username: string;
  isViewerOwner: boolean;
  isAuthenticated: boolean;
  initialStatus: AstroProfileDetails["friendship_status"];
};

export function FriendButton({
  username,
  isViewerOwner,
  isAuthenticated,
  initialStatus,
}: Readonly<FriendButtonProps>) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isViewerOwner) {
    return null;
  }

  async function submit(method: "POST" | "DELETE", action?: "request" | "accept" | "decline") {
    const response = await fetch(`/api/profiles/${username}/friendship`, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: method === "POST" ? JSON.stringify(action ? { action } : {}) : undefined,
    });

    const payload = (await response.json()) as {
      error?: string;
      friendshipStatus?: AstroProfileDetails["friendship_status"];
    };

    if (!response.ok) {
      throw new Error(payload.error ?? "Arkadaşlık işlemi tamamlanamadı.");
    }

    setStatus(payload.friendshipStatus ?? "none");
    router.refresh();
  }

  async function handleAction(action: "request" | "accept" | "decline" | "remove") {
    if (!isAuthenticated) {
      router.push(`/giris?next=${encodeURIComponent(`/u/${username}`)}`);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      if (action === "remove") {
        await submit("DELETE");
      } else if (action === "decline") {
        await submit("POST", "decline");
      } else {
        await submit("POST", action);
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Arkadaşlık işlemi tamamlanamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      {status === "incoming_pending" ? (
        <div className="button-row">
          <button className="button" type="button" onClick={() => handleAction("accept")} disabled={busy}>
            {busy ? "Kaydediliyor..." : "İsteği Kabul Et"}
          </button>
          <button className="button--muted" type="button" onClick={() => handleAction("decline")} disabled={busy}>
            Reddet
          </button>
        </div>
      ) : (
        <button
          className={status === "friends" || status === "outgoing_pending" ? "button--muted" : "button"}
          type="button"
          onClick={() =>
            handleAction(
              status === "friends"
                ? "remove"
                : status === "outgoing_pending"
                  ? "remove"
                  : "request",
            )
          }
          disabled={busy}
        >
          {busy
            ? "Kaydediliyor..."
            : status === "friends"
              ? "Arkadaşlığı Kaldır"
              : status === "outgoing_pending"
                ? "İstek Gönderildi"
                : "Arkadaş Ekle"}
        </button>
      )}
      {error ? <p className="message--error">{error}</p> : null}
      {!isAuthenticated ? (
        <p className="tiny-copy">Arkadaş eklemek için giriş yapman gerekir.</p>
      ) : null}
      {status === "friends" ? <p className="tiny-copy">Bu kullanıcıyla arkadaşsınız.</p> : null}
    </div>
  );
}
