"use client";

import { useState } from "react";

export function NewsletterSignup({
  source,
  title = "Her sabah burç yorumun e-postana gelsin",
  description = "Günlük yorumunu okumak için siteye gelmeyi hatırlamana gerek kalmasın. İstediğin an tek tıkla çıkarsın.",
  zodiacSign,
}: Readonly<{
  source: "natal" | "daily" | "home" | "compatibility" | "zodiac" | "guides";
  title?: string;
  description?: string;
  zodiacSign?: string;
}>) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source, zodiacSign }),
      });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Kayıt tamamlanamadı.");
      setDone(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Kayıt tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className="card newsletter newsletter--done">
        <h2 className="section-title">Listeye eklendin</h2>
        <p className="page-copy">
          Teşekkürler. Bundan sonra yeni içerikleri ve günlük yorumunu e-postana göndereceğiz.
        </p>
      </section>
    );
  }

  return (
    <section className="card newsletter">
      <h2 className="section-title">{title}</h2>
      <p className="page-copy">{description}</p>
      <form className="newsletter__form" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor={`newsletter-${source}`}>
          E-posta adresin
        </label>
        <input
          id={`newsletter-${source}`}
          type="email"
          autoComplete="email"
          placeholder="ornek@eposta.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={busy}
          required
        />
        <button className="button" type="submit" disabled={busy || email.trim().length < 5}>
          {busy ? "Gönderiliyor..." : "Katıl"}
        </button>
      </form>
      {error ? (
        <p className="message--error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="tiny-copy">Spam yok. Tek tıkla çıkabilirsin.</p>
    </section>
  );
}
