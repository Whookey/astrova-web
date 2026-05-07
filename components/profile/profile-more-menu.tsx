"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { startNavigationFeedback } from "@/lib/navigation-feedback";

export function ProfileMoreMenu({
  username,
  profileId,
  isAuthenticated,
}: Readonly<{
  username: string;
  profileId: string;
  isAuthenticated: boolean;
}>) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  async function handleReport() {
    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push(`/giris?next=${encodeURIComponent(`/u/${username}`)}`);
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetType: "profile",
          targetId: profileId,
          reason: "other",
          details: "",
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Şikayet gönderilemedi.");
      }

      setMessage("Şikayet alındı.");
      setOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Şikayet gönderilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBlock() {
    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push(`/giris?next=${encodeURIComponent(`/u/${username}`)}`);
      return;
    }

    if (!window.confirm(`@${username} engellensin mi?`)) {
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`/api/blocks/${username}`, {
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Kullanıcı engellenemedi.");
      }
      setMessage("Kullanıcı engellendi.");
      setOpen(false);
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Kullanıcı engellenemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="profile-more-menu" ref={rootRef}>
      <button
        type="button"
        className="kebab-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Diğer işlemler"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">•••</span>
      </button>

      {open ? (
        <div className="header-dropdown" role="menu" aria-label="Profil işlemleri">
          <button
            className="header-dropdown__item header-dropdown__item--button"
            type="button"
            onClick={handleReport}
            disabled={busy}
          >
            Şikayet et
          </button>
          <button
            className="header-dropdown__item header-dropdown__item--button"
            type="button"
            onClick={handleBlock}
            disabled={busy}
          >
            Engelle
          </button>
        </div>
      ) : null}

      {error ? <p className="message--error">{error}</p> : null}
      {message ? <p className="message--success">{message}</p> : null}
    </div>
  );
}
