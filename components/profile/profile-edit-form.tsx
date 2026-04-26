"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AstroProfileDetails } from "@/lib/domain/astrova";
import { Card } from "@/components/ui/card";
import { getZodiacSignFromBirthDate } from "@/lib/supabase/auth";
import { formatZodiacSign } from "@/lib/format/astrova";
import { sanitizeUsername } from "@/lib/profile/validation";
import { ButtonLink } from "@/components/ui/button-link";

type SaveState = {
  error: string | null;
  success: string | null;
};

function initialForName(displayName: string) {
  return displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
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
        | { error?: string }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "Profil güncellenemedi.");
      }

      setState({ error: null, success: "Profilin kaydedildi." });
      router.refresh();
    } catch (error) {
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
        | { error?: string; avatarUrl?: string }
        | null;

      if (!response.ok || !payload?.avatarUrl) {
        throw new Error(payload?.error ?? "Profil fotoğrafı yüklenemedi.");
      }

      setAvatarUrl(payload.avatarUrl);
      setState({ error: null, success: "Profil fotoğrafın güncellendi." });
      router.refresh();
    } catch (error) {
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
                <span className="muted">
                  Astrova&apos;nın ortak avatar alanında saklanır.
                </span>
                <label className="button--muted" style={{ width: "fit-content" }}>
                  {uploadingAvatar ? "Yükleniyor..." : "Fotoğraf yükle"}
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
                ? "Kullanıcı adında küçük harf, sayı ve alt çizgi kullanabilirsin."
                : `Kullanıcı adını yeniden değiştirebileceğin tarih: ${profile.next_username_change_at_label}.`}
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
              <span className="meta-chip">Yıldız Seviyesi: {profile.star_level}</span>
              {profile.total_stars !== null ? (
                <span className="meta-chip">Toplam Yıldız: {profile.total_stars}</span>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="bio">Biyografi</label>
              <textarea
                id="bio"
                name="bio"
                maxLength={140}
                placeholder="Kısa bir tanıtım yazabilirsin"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
              />
            </div>

            {state.error ? <p className="message--error" role="alert">{state.error}</p> : null}
            {state.success ? <p className="message--success" role="status">{state.success}</p> : null}

            <div className="button-row">
              <button className="button" type="submit" disabled={saving}>
                {saving ? "Kaydediliyor..." : "Profili Kaydet"}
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
