"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { publicEnvAvailable } from "@/lib/config/env";
import { startNavigationFeedback } from "@/lib/navigation-feedback";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import {
  ensureUsernameAvailable,
  getZodiacSignFromBirthDate,
} from "@/lib/supabase/auth";

function toFriendlyRegisterError(message: string) {
  const value = message.toLowerCase();

  if (value.includes("already") || value.includes("dolu") || value.includes("username")) {
    return "Bu kullanıcı adı dolu. Farklı bir ad deneyebilirsin.";
  }

  if (value.includes("password")) {
    return "Şifren en az 8 karakter olmalı.";
  }

  if (value.includes("email") && value.includes("invalid")) {
    return "E-posta adresini kontrol et.";
  }

  if (value.includes("rate") || value.includes("too many")) {
    return "Çok sık denedin. Birazdan tekrar deneyebilirsin.";
  }

  return "Kayıt tamamlanamadı. Bilgileri kontrol edip tekrar dene.";
}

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
      const usernameAvailable = await ensureUsernameAvailable(supabase, cleanUsername);

      if (!usernameAvailable) {
        throw new Error("Bu kullanıcı adı dolu.");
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
        setMessage("Hesabın hazır.");
        const next = nextPath;
        startNavigationFeedback("Profilin açılıyor...");
        router.push(next && next.startsWith("/") ? next : `/u/${cleanUsername}`);
        router.refresh();
      } else {
        setMessage("Hesabın oluşturuldu. Devam etmek için e-postanı doğrula.");
      }
    } catch (submitError) {
      const rawMessage = submitError instanceof Error ? submitError.message : "";
      setError(toFriendlyRegisterError(rawMessage));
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
          placeholder="ornek@eposta.com"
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
          placeholder="astrova_kullanici"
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
          placeholder="Profilinde görünecek ad"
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
          placeholder="Kendinden kısaca bahset"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
      </div>
      <p className="field-hint">Bilgilerin hesabına kaydedilir.</p>
      {!publicEnvAvailable ? (
        <p className="message--error">Kayıt şu anda kullanılamıyor. Lütfen daha sonra tekrar dene.</p>
      ) : null}
      {error ? <p className="message--error" role="alert">{error}</p> : null}
      {message ? (
        <p className="message--success" role="status">
          {message} <Link href="/giris">Giriş sayfasına git</Link>
        </p>
      ) : null}
      <div className="button-row">
        <button className="button" type="submit" disabled={!canSubmit}>
          {busy ? "Hazırlanıyor..." : "Kayıt Ol"}
        </button>
      </div>
    </form>
  );
}
