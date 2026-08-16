"use client";

import { useState } from "react";
import { publicEnvAvailable } from "@/lib/config/env";
import { startNavigationFeedback } from "@/lib/navigation-feedback";
import { signInWithIdentifier } from "@/lib/supabase/auth";
import { safeInternalPath } from "@/lib/auth/safe-path";

// /api/auth/login already returns a user-facing Turkish message for every
// failure it can distinguish. Anything else (network drop, unexpected shape)
// falls back to a generic line.
function toFriendlyLoginError(message: string) {
  const value = message.trim();
  if (value.length > 0 && value.length <= 120) {
    return value;
  }
  return "Giriş yapılamadı. Bilgilerini kontrol edip tekrar dene.";
}

export function LoginForm({
  nextPath,
}: Readonly<{
  nextPath?: string | null;
}>) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    publicEnvAvailable && !busy && identifier.trim().length >= 3 && password.length >= 6;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      await signInWithIdentifier({ identifier, password });
      setMessage("Giriş başarılı.");
      startNavigationFeedback("Açılıyor...");
      // Full navigation rather than router.push: the session now lives in
      // cookies written by the server, and a hard load guarantees every
      // client (including the realtime socket) starts from that session.
      window.location.assign(safeInternalPath(nextPath) ?? "/");
      // Keep busy=true — the page is being replaced.
      return;
    } catch (submitError) {
      const rawMessage = submitError instanceof Error ? submitError.message : "";
      setError(toFriendlyLoginError(rawMessage));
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
