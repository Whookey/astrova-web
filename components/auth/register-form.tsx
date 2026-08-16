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
import { safeInternalPath } from "@/lib/auth/safe-path";

function mapRegisterError(raw: string): string {
  const m = raw.toLowerCase();
  // Username taken — thrown explicitly before signUp
  if (m === "username_taken") {
    return "Bu kullanıcı adı alınmış. Farklı bir ad dene.";
  }
  // Email already registered — detected from identities[] being empty, or
  // from Supabase returning "User already registered" when confirmation is off
  if (m === "email_taken" || m.includes("user already registered") || m.includes("already registered")) {
    return "Bu e-posta adresi zaten kayıtlı. Giriş yapmayı dene.";
  }
  if (m.includes("password") || m.includes("şifre")) {
    return "Şifren en az 8 karakter olmalı.";
  }
  if (m.includes("email") && (m.includes("invalid") || m.includes("format"))) {
    return "Geçerli bir e-posta adresi gir.";
  }
  if (m.includes("rate") || m.includes("too many")) {
    return "Çok sık denedin. Birazdan tekrar dene.";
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
  const [redirecting, setRedirecting] = useState(false);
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
    if (!supabase) return;

    setBusy(true);
    setError(null);
    setMessage(null);

    let isRedirecting = false;

    try {
      // 1. Username availability check (before hitting Supabase auth)
      const usernameAvailable = await ensureUsernameAvailable(supabase, cleanUsername);
      if (!usernameAvailable) {
        throw new Error("username_taken");
      }

      // 2. Register
      const zodiacSign = getZodiacSignFromBirthDate(birthDate);
      const { data, error: signUpError } = await supabase.auth.signUp({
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

      if (signUpError) throw signUpError;

      // 3a. Supabase silently returns identities:[] when the email is already
      //     registered AND email confirmation is enabled. Detect this explicitly.
      if (!data.session && (data.user?.identities?.length ?? -1) === 0) {
        throw new Error("email_taken");
      }

      // 3b. Auto-login — user is authenticated, redirect immediately
      if (data.session) {
        // Offer email verification without blocking on it. The account is
        // already usable; if the mail fails to send the user simply sees the
        // dismissible prompt in the app shell instead.
        void fetch("/api/auth/verify-email", { method: "POST" }).catch(() => {});

        isRedirecting = true;
        setRedirecting(true);
        setMessage("Kayıt başarılı! Yönlendiriliyorsun...");
        startNavigationFeedback("Profilin açılıyor...");
        router.push(safeInternalPath(nextPath) ?? `/u/${cleanUsername}`);
        router.refresh();
        return; // keep busy=true until navigation completes
      }

      // 3c. Email confirmation required — user not yet logged in
      setMessage("Hesabın oluşturuldu! E-postanı kontrol edip hesabını doğrula.");
    } catch (submitError) {
      const rawMessage = submitError instanceof Error ? submitError.message : "";
      setError(mapRegisterError(rawMessage));
    } finally {
      if (!isRedirecting) setBusy(false);
    }
  }

  const isLocked = busy || redirecting;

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
          disabled={isLocked}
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
          disabled={isLocked}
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
          disabled={isLocked}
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
          disabled={isLocked}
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
          disabled={isLocked}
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
          disabled={isLocked}
        />
      </div>
      <p className="field-hint">Bilgilerin hesabına kaydedilir.</p>
      {!publicEnvAvailable ? (
        <p className="message--error">Kayıt şu anda kullanılamıyor. Lütfen daha sonra tekrar dene.</p>
      ) : null}
      {error ? <p className="message--error" role="alert">{error}</p> : null}
      {message ? (
        <p className="message--success" role="status">
          {message}
          {/* Only show the login link when email confirmation is required
              (not redirecting = no auto session). */}
          {!redirecting ? (
            <> <Link href="/giris">Giriş sayfasına git</Link></>
          ) : null}
        </p>
      ) : null}
      <div className="button-row">
        <button className="button" type="submit" disabled={!canSubmit || isLocked}>
          {redirecting ? "Yönlendiriliyorsun..." : busy ? "Hesap oluşturuluyor..." : "Kayıt Ol"}
        </button>
      </div>
    </form>
  );
}
