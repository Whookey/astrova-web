"use client";

import { useState } from "react";
import Link from "next/link";

export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = !busy && identifier.trim().length >= 3;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: { message?: string };
      };

      if (!response.ok) {
        throw new Error(payload.error?.message ?? "İstek gönderilemedi.");
      }

      // The API answers identically for known and unknown accounts, so the UI
      // must not imply the address was found either.
      setSent(true);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "İstek gönderilemedi. Birazdan tekrar dene.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card page-stack">
        <p className="message--success" role="status">
          Bu hesap kayıtlıysa şifre sıfırlama bağlantısını e-posta adresine gönderdik.
        </p>
        <p className="tiny-copy">
          Gelen kutunda göremezsen spam klasörüne de bak. Bağlantı tek kullanımlıktır ve
          kısa süre sonra geçersiz olur.
        </p>
        <p className="muted">
          <Link href="/giris">Giriş sayfasına dön</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="identifier">E-posta veya kullanıcı adı</label>
        <input
          id="identifier"
          name="identifier"
          autoComplete="username"
          placeholder="ornek@eposta.com"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          disabled={busy}
          required
        />
      </div>
      <p className="field-hint">
        Hesabına bağlı e-posta adresine tek kullanımlık bir sıfırlama bağlantısı göndeririz.
      </p>
      {error ? (
        <p className="message--error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="button-row">
        <button className="button" type="submit" disabled={!canSubmit}>
          {busy ? "Gönderiliyor..." : "Sıfırlama bağlantısı gönder"}
        </button>
      </div>
    </form>
  );
}
