"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function BlockUserButton({
  username,
  blocked = false,
}: Readonly<{
  username: string;
  blocked?: boolean;
}>) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleToggle() {
    if (blocked) {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch(`/api/blocks/${username}`, {
          method: "DELETE",
        });
        const payload = (await response.json()) as { error?: string };
        if (!response.ok) {
          throw new Error(payload.error ?? "Kullanıcının engeli kaldırılamadı.");
        }
        router.refresh();
      } catch (submitError) {
        setError(
          submitError instanceof Error
            ? submitError.message
            : "Kullanıcının engeli kaldırılamadı.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    const confirmed = window.confirm(
      `@${username} engellensin mi? Engellediğinde profilini ve içeriklerini görmezsin.`,
    );
    if (!confirmed) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/blocks/${username}`, {
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Kullanıcı engellenemedi.");
      }
      router.push("/profil/ayarlar");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Kullanıcı engellenemedi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <button className="button--muted" type="button" onClick={handleToggle} disabled={busy}>
        {busy ? "Kaydediliyor..." : blocked ? "Engeli Kaldır" : "Engelle"}
      </button>
      {error ? <p className="message--error">{error}</p> : null}
    </div>
  );
}
