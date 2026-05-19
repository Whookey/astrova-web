"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast-provider";
import type { AstroProfileDetails } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";
import { sanitizeUsername } from "@/lib/profile/validation";
import { getZodiacSignFromBirthDate } from "@/lib/supabase/auth";

type SaveState = {
  error: string | null;
  success: string | null;
};

function initialForName(displayName: string) {
  return displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("tr-TR"))
    .join("");
}

export function ProfileEditForm({
  profile,
}: Readonly<{
  profile: AstroProfileDetails & {
    can_change_username: boolean;
    next_username_change_at_label: string | null;
  };
}>) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [username, setUsername] = useState(profile.username);
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [birthDate, setBirthDate] = useState(profile.birth_date?.slice(0, 10) ?? "1995-08-10");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [state, setState] = useState<SaveState>({ error: null, success: null });

  const zodiacPreview = useMemo(() => getZodiacSignFromBirthDate(birthDate), [birthDate]);
  const canChangeUsername = profile.can_change_username;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setState({ error: null, success: null });

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username,
          displayName,
          birthDate,
          bio,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            success?: boolean;
            error?: { message?: string } | string;
          }
        | null;

      const messageFromApi =
        typeof payload?.error === "string" ? payload.error : payload?.error?.message;

      if (!response.ok) {
        throw new Error(messageFromApi ?? "Profil güncellenemedi.");
      }

      setState({ error: null, success: "Profil güncellendi." });
      pushToast({ type: "success", message: "Profilin güncellendi." });
      router.refresh();
    } catch (error) {
      pushToast({ type: "error", message: "Profil güncellenemedi." });
      setState({
        error: error instanceof Error ? error.message : "Profil güncellenemedi.",
        success: null,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setUploadingAvatar(true);
    setState({ error: null, success: null });

    try {
      const formData = new FormData();
      formData.set("avatar", file);

      const response = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { avatarUrl?: string }; error?: { message?: string } | string }
        | null;

      const messageFromApi =
        typeof payload?.error === "string" ? payload.error : payload?.error?.message;
      const nextAvatarUrl = payload?.data?.avatarUrl;

      if (!response.ok || !nextAvatarUrl) {
        throw new Error(messageFromApi ?? "Profil fotoğrafı yüklenemedi.");
      }

      setAvatarUrl(nextAvatarUrl);
      setState({ error: null, success: "Profil fotoğrafın güncellendi." });
      pushToast({ type: "success", message: "Profil fotoğrafın güncellendi." });
      router.refresh();
    } catch (error) {
      pushToast({ type: "error", message: "Profil fotoğrafı yüklenemedi." });
      setState({
        error: error instanceof Error ? error.message : "Profil fotoğrafı yüklenemedi.",
        success: null,
      });
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  return (
    <div className="page-stack">
      <Card>
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="page-stack">
            <div className="profile-summary">
              {avatarUrl ? (
                <Image
                  className="avatar avatar--large"
                  src={avatarUrl}
                  alt={`${displayName} profil fotoğrafı`}
                  width={72}
                  height={72}
                />
              ) : (
                <div className="avatar avatar--large">{initialForName(displayName)}</div>
              )}
              <div className="page-stack">
                <strong className="author-name">Profil fotoğrafı</strong>
                <span className="muted">Fotoğrafın profilinde görünür.</span>
                <label className="button--muted" style={{ width: "fit-content" }}>
                  {uploadingAvatar ? "Yükleniyor..." : "Fotoğraf Yükle"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarChange}
                    disabled={uploadingAvatar}
                    hidden
                  />
                </label>
              </div>
            </div>

            <div className="field">
              <label htmlFor="username">Kullanıcı adı</label>
              <input
                id="username"
                name="username"
                value={username}
                readOnly={!canChangeUsername}
                onChange={(event) => setUsername(sanitizeUsername(event.target.value))}
              />
            </div>
            <p className="field-hint">
              {canChangeUsername
                ? "Küçük harf, sayı ve alt çizgi kullanabilirsin."
                : `Kullanıcı adını tekrar değiştirebileceğin tarih: ${profile.next_username_change_at_label}.`}
            </p>

            <div className="field">
              <label htmlFor="displayName">Görünen ad</label>
              <input
                id="displayName"
                name="displayName"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="birthDate">Doğum tarihi</label>
              <input
                id="birthDate"
                name="birthDate"
                type="date"
                min="1940-01-01"
                max={new Date().toISOString().slice(0, 10)}
                value={birthDate}
                onChange={(event) => setBirthDate(event.target.value)}
              />
            </div>

            <div className="meta-row">
              <span className="meta-chip">Burç: {formatZodiacSign(zodiacPreview)}</span>
              <span className="meta-chip">Seviye: {profile.star_level}</span>
              {profile.total_stars !== null ? <span className="meta-chip">Yıldız: {profile.total_stars}</span> : null}
            </div>

            <div className="field">
              <label htmlFor="bio">Biyografi</label>
              <textarea
                id="bio"
                name="bio"
                maxLength={140}
                placeholder="Kendinden kısaca bahset"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
              />
            </div>

            {state.error ? <p className="message--error" role="alert">{state.error}</p> : null}
            {state.success ? <p className="message--success" role="status">{state.success}</p> : null}

            <div className="button-row">
              <button className="button" type="submit" disabled={saving}>
                {saving ? "Kaydediliyor..." : "Kaydet"}
              </button>
              <ButtonLink href={`/u/${sanitizeUsername(username) || profile.username}`} variant="muted">
                Profili Gör
              </ButtonLink>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}
