"use client";

import { useState } from "react";

// Raporunu kaybeden müşterinin kendi kendine çözebildiği yer.
//
// E-posta tek teslim kanalıydı: spam klasörü, yanlış yazılmış adres ya da
// silinmiş bir posta müşteriyi ürününden ediyordu ve tek çare destek yazmaktı.
// İki bilgi soruyoruz — sipariş numarası ve doğum tarihi — çünkü numara
// ekranlarda ve e-postalarda dolaşan bir dize; ikinci parça onu görene değil,
// siparişin sahibine ait.

type Sonuc =
  | { state: "ready"; url: string; deliveredAt: string | null }
  | { state: "preparing" | "unpaid" | "unmatched"; message: string };

export function FindReportForm({
  contactEmail,
  initialCode = "",
}: Readonly<{ contactEmail: string; initialCode?: string }>) {
  const [code, setCode] = useState(initialCode);
  const [birthDate, setBirthDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Sonuc | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);

    if (!code.trim() || !birthDate) {
      setError("Sipariş numaranı ve doğum tarihini gir.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/natal/find", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referenceCode: code, birthDate }),
      });
      const payload = (await response.json()) as {
        success: boolean;
        data: Sonuc | null;
        error: { message: string } | null;
      };

      if (!payload.success || !payload.data) {
        setError(payload.error?.message ?? "Şu anda sorgulayamadık, birazdan tekrar dene.");
        return;
      }
      setResult(payload.data);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <form className="picker-card picker-card--stack" onSubmit={handleSubmit}>
        <div className="picker-card__fields">
          <div className="field">
            <label htmlFor="find-code">Sipariş numaran</label>
            <input
              id="find-code"
              type="text"
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="AST-K7M2QP"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
          </div>
          <div className="field">
            <label htmlFor="find-date">Doğum tarihin</label>
            <input
              id="find-date"
              type="date"
              min="1920-01-01"
              max="2030-12-31"
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
            />
          </div>
        </div>
        <button className="button" type="submit" disabled={busy}>
          {busy ? "Aranıyor…" : "Raporumu bul"}
        </button>
      </form>

      {error ? (
        <p className="message--error" role="alert">
          {error}
        </p>
      ) : null}

      {result?.state === "ready" ? (
        <section className="result-card" aria-live="polite">
          <h2 className="section-title">Raporun hazır</h2>
          <p className="page-copy">
            Aşağıdaki bağlantı senin raporun. Yer imlerine ekleyebilir ya da yazdırabilirsin.
          </p>
          <div className="inline-actions">
            <a className="button" href={result.url}>
              Raporumu aç
            </a>
          </div>
        </section>
      ) : null}

      {result && result.state !== "ready" ? (
        <p className="message" role="status">
          {result.message}
          {result.state === "unmatched" ? (
            <>
              {" "}
              Bulamazsan <a href={`mailto:${contactEmail}`}>{contactEmail}</a> adresine yaz;
              siparişini biz buluruz.
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
