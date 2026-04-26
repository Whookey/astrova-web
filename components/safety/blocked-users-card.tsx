"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BlockedUser } from "@/lib/domain/astrova";

export function BlockedUsersCard({
  users,
}: Readonly<{
  users: BlockedUser[];
}>) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUnblock(user: BlockedUser) {
    setBusyId(user.id);
    setError(null);
    try {
      const response = await fetch(`/api/blocks/${user.username}`, {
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
      setBusyId(null);
    }
  }

  return (
    <div className="page-stack">
      {users.length === 0 ? (
        <p className="muted">Bu hesap için engellenmiş kullanıcı yok.</p>
      ) : (
        <div className="settings-list">
          {users.map((user) => (
            <div key={user.id} className="settings-item blocked-user-row">
              <div className="profile-summary">
                {user.avatar_url ? (
                  <Image
                    className="avatar"
                    src={user.avatar_url}
                    alt={`${user.display_name} profil fotoğrafı`}
                    width={48}
                    height={48}
                  />
                ) : (
                  <div className="avatar">
                    {user.display_name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part.charAt(0).toUpperCase())
                      .join("")}
                  </div>
                )}
                <div className="profile-copy">
                  <strong className="profile-name">{user.display_name}</strong>
                  <span className="profile-handle">@{user.username}</span>
                </div>
              </div>
              <div className="inline-actions">
                <button
                  className="button"
                  type="button"
                  disabled={busyId === user.id}
                  onClick={() => handleUnblock(user)}
                >
                  {busyId === user.id ? "Kaydediliyor..." : "Engeli Kaldır"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {error ? <p className="message--error" role="alert">{error}</p> : null}
    </div>
  );
}
