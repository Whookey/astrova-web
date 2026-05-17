"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { publicEnvAvailable } from "@/lib/config/env";
import { startNavigationFeedback } from "@/lib/navigation-feedback";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { signInWithIdentifier } from "@/lib/supabase/auth";

function toFriendlyLoginError(message: string) {
  const value = message.toLowerCase();

  if (value.includes("invalid login") || value.includes("invalid") || value.includes("credentials")) {
    return "E-posta/kullanıcı adı veya şifre hatalı.";
  }

  if (value.includes("email not confirmed") || value.includes("doğrula") || value.includes("confirm")) {
    return "Önce e-posta adresini doğrulamalısın.";
  }

  if (value.includes("too many") || value.includes("rate")) {
    return "Çok sık denedin. Birazdan tekrar deneyebilirsin.";
  }

  return "Giriş yapılamadı. Bilgilerini kontrol edip tekrar dene.";
}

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
      setMessage("Giriş başarılı.");
      startNavigationFeedback("Açılıyor...");
      router.push(next && next.startsWith("/") ? next : "/");
      router.refresh();
    } catch (submitError) {
      const rawMessage = submitError instanceof Error ? submitError.message : "";
      setError(toFriendlyLoginError(rawMessage));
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
          placeholder="kullaniciadi veya ornek@eposta.com"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          disabled={busy}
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
          placeholder="Şifreni gir"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={busy}
          required
        />
      </div>
      {!publicEnvAvailable ? (
        <p className="message--error">Giriş şu anda kullanılamıyor. Lütfen daha sonra tekrar dene.</p>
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
