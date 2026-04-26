"use client";

import { useState } from "react";
import type { PublicLocale } from "@/lib/content/public-content";
import { zodiacSigns } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";

export function NewsletterForm({
  locale,
}: Readonly<{
  locale: PublicLocale;
}>) {
  const [email, setEmail] = useState("");
  const [zodiacSign, setZodiacSign] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          language: locale,
          zodiacSign: zodiacSign || null,
          consent,
        }),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        data?: { accepted?: boolean; message?: string } | null;
        error?: { message?: string } | string;
      };
      const messageFromApi =
        typeof payload.error === "string"
          ? payload.error
          : payload.error?.message;

      if (!response.ok || !payload.data?.accepted) {
        throw new Error(
          messageFromApi ??
            (locale === "tr"
              ? "Kayıt şu anda alınamıyor. Lütfen daha sonra tekrar dene."
              : "Subscription is unavailable right now. Please try again later."),
        );
      }

      setEmail("");
      setZodiacSign("");
      setConsent(false);
      setMessage(
        payload.data.message ??
          (locale === "tr"
            ? "Kaydın alındı. Yeni içerikler yayınlandığında haber vereceğiz."
            : "You are subscribed. We will notify you when new guides are published."),
      );
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : locale === "tr"
            ? "Kayıt alınamadı."
            : "Subscription failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card page-stack" onSubmit={handleSubmit}>
      <strong>{locale === "tr" ? "E-posta Bülteni" : "Newsletter"}</strong>
      <p className="muted">
        {locale === "tr"
          ? "Haftalık ve aylık astroloji rehberlerini e-posta ile al."
          : "Get weekly and monthly astrology guides by email."}
      </p>
      <div className="field">
        <label htmlFor="newsletter-email">Email</label>
        <input
          id="newsletter-email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="ornek@eposta.com"
        />
      </div>
      <div className="field">
        <label htmlFor="newsletter-zodiac">
          {locale === "tr" ? "Burç (opsiyonel)" : "Zodiac sign (optional)"}
        </label>
        <select
          id="newsletter-zodiac"
          value={zodiacSign}
          onChange={(event) => setZodiacSign(event.target.value)}
        >
          <option value="">{locale === "tr" ? "Seçmek istemiyorum" : "No preference"}</option>
          {zodiacSigns.map((sign) => (
            <option key={sign} value={sign}>
              {formatZodiacSign(sign)}
            </option>
          ))}
        </select>
      </div>
      <label className="tiny-copy" htmlFor="newsletter-consent" style={{ display: "flex", gap: "8px", alignItems: "start" }}>
        <input
          id="newsletter-consent"
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          required
          style={{ marginTop: "2px" }}
        />
        <span>
          {locale === "tr"
            ? "E-posta içerikleri almak için onay veriyorum."
            : "I agree to receive newsletter emails."}
        </span>
      </label>
      {error ? <p className="message--error">{error}</p> : null}
      {message ? <p className="message--success">{message}</p> : null}
      <button className="button" type="submit" disabled={busy}>
        {busy
          ? locale === "tr"
            ? "Kaydediliyor..."
            : "Saving..."
          : locale === "tr"
            ? "Kaydol"
            : "Subscribe"}
      </button>
    </form>
  );
}
