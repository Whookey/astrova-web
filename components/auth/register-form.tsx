"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { publicEnvAvailable } from "@/lib/config/env";
import {
  ensureUsernameAvailable,
  getZodiacSignFromBirthDate,
} from "@/lib/supabase/auth";

export function RegisterForm({
  nextPath,
}: Readonly<{
  nextPath?: string | null;
}>) {
  const router = useRouter();
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const cleanUsername = username.trim().toLowerCase();
  const canSubmit =
    publicEnvAvailable &&
    !busy &&
    !!supabase &&
    email.trim().includes("@") &&
    password.length >= 8 &&
    cleanUsername.length >= 3 &&
    /^[a-z0-9_]+$/.test(cleanUsername) &&
    displayName.trim().length >= 2 &&
    birthDate.length > 0;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const usernameAvailable = await ensureUsernameAvailable(
        supabase,
        cleanUsername,
      );

      if (!usernameAvailable) {
        throw new Error("Bu kullanıcı adı zaten kullanılıyor.");
      }

      const zodiacSign = getZodiacSignFromBirthDate(birthDate);
      const response = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            username: cleanUsername,
            display_name: displayName.trim(),
            birth_date: birthDate,
            zodiac_sign: zodiacSign,
            bio: bio.trim(),
          },
        },
      });

      if (response.error) {
        throw response.error;
      }

      if (response.data.session) {
        setMessage("Hesabın oluşturuldu ve giriş yapıldı.");
        const next = nextPath;
        router.push(next && next.startsWith("/") ? next : `/u/${cleanUsername}`);
        router.refresh();
      } else {
        setMessage(
          "Hesabın oluşturuldu. E-posta doğrulaması açıksa önce onu tamamlaman gerekir.",
        );
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Kayıt tamamlanamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="email">E-posta</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="sen@astrova.app"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="password">Şifre</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="En az 8 karakter"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="username">Kullanıcı adı</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          placeholder="astrova_kullanici_adi"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="displayName">Görünen ad</label>
        <input
          id="displayName"
          name="displayName"
          placeholder="Toplulukta nasıl görüneceksin?"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="birthDate">Doğum tarihi</label>
        <input
          id="birthDate"
          name="birthDate"
          type="date"
          max={new Date().toISOString().slice(0, 10)}
          value={birthDate}
          onChange={(event) => setBirthDate(event.target.value)}
          required
        />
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
      <p className="field-hint">
        Kayıt doğrudan Astrova&apos;nın mevcut hesap ve profil akışına yazılır.
      </p>
      {!publicEnvAvailable ? (
        <p className="message--error">
          Gerekli genel Supabase değişkenleri eksik olduğu için kayıt kapalı.
        </p>
      ) : null}
      {error ? <p className="message--error" role="alert">{error}</p> : null}
      {message ? (
        <p className="message--success" role="status">
          {message} <Link href="/giris">Giriş sayfasına git</Link>
        </p>
      ) : null}
      <div className="button-row">
        <button className="button" type="submit" disabled={!canSubmit}>
          {busy ? "Hesap oluşturuluyor..." : "Kayıt Ol"}
        </button>
      </div>
    </form>
  );
}
