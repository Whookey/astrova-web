"use client";

import { useMemo, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function ResetPasswordForm() {
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tooShort = password.length > 0 && password.length < 8;
  const mismatch = confirmation.length > 0 && password !== confirmation;
  const canSubmit =
    !busy && !!supabase && password.length >= 8 && password === confirmation;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;

    setBusy(true);
    setError(null);

    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      // Hard navigation so every server component re-reads the refreshed
      // session cookie, the same reason the login form does not use router.push.
      window.location.assign("/?sifre=guncellendi");
    } catch (submitError) {
      const raw =
        submitError instanceof Error ? submitError.message.toLowerCase() : "";
      if (raw.includes("should be different") || raw.includes("same as the old")) {
        setError("Yeni şifren eskisinden farklı olmalı.");
      } else if (raw.includes("session") || raw.includes("jwt") || raw.includes("token")) {
        setError("Bağlantının süresi dolmuş. Sıfırlama bağlantısını tekrar iste.");
      } else if (raw.includes("password")) {
        setError("Şifren en az 8 karakter olmalı.");
      } else {
        setError("Şifre güncellenemedi. Birazdan tekrar dene.");
      }
      setBusy(false);
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="new-password">Yeni şifre</label>
        <input
          id="new-password"
          name="new-password"
          type="password"
          autoComplete="new-password"
          placeholder="En az 8 karakter"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={busy}
          required
        />
        {tooShort ? <p className="field-hint">Şifren en az 8 karakter olmalı.</p> : null}
      </div>
      <div className="field">
        <label htmlFor="confirm-password">Yeni şifre (tekrar)</label>
        <input
          id="confirm-password"
          name="confirm-password"
          type="password"
          autoComplete="new-password"
          placeholder="Şifreni tekrar yaz"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          disabled={busy}
          required
        />
        {mismatch ? <p className="field-hint">Şifreler eşleşmiyor.</p> : null}
      </div>
      {error ? (
        <p className="message--error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="button-row">
        <button className="button" type="submit" disabled={!canSubmit}>
          {busy ? "Güncelleniyor..." : "Şifremi güncelle"}
        </button>
      </div>
    </form>
  );
}
