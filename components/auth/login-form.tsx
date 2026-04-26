"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { publicEnvAvailable } from "@/lib/config/env";
import { signInWithIdentifier } from "@/lib/supabase/auth";

export function LoginForm({
  nextPath,
}: Readonly<{
  nextPath?: string | null;
}>) {
  const router = useRouter();
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    publicEnvAvailable &&
    !busy &&
    identifier.trim().length >= 3 &&
    password.length >= 6 &&
    supabase !== null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      await signInWithIdentifier(supabase, {
        identifier,
        password,
      });
      const next = nextPath;
      setMessage("Giriş yapıldı. Topluluk akışına yönlendiriliyorsun.");
      router.push(next && next.startsWith("/") ? next : "/");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Giriş tamamlanamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="identifier">E-posta veya kullanıcı adı</label>
        <input
          id="identifier"
          name="identifier"
          autoComplete="username"
          placeholder="burcunyildizi veya kullanici@example.com"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="password">Şifre</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="En az 6 karakter"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      <p className="field-hint">
        Bu form, Astrova&apos;nın mevcut altyapısını ve mobilde kullanılan giriş düzenini kullanır.
      </p>
      {!publicEnvAvailable ? (
        <p className="message--error">
          Gerekli genel Supabase değişkenleri eksik olduğu için giriş kapalı.
        </p>
      ) : null}
      {error ? <p className="message--error" role="alert">{error}</p> : null}
      {message ? <p className="message--success" role="status">{message}</p> : null}
      <div className="button-row">
        <button className="button" type="submit" disabled={!canSubmit}>
          {busy ? "Giriş yapılıyor..." : "Giriş Yap"}
        </button>
      </div>
    </form>
  );
}
