"use client";

import { useState } from "react";

export function AdminGiris() {
  const [sifre, setSifre] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);

  async function gir(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    setHata(null);
    try {
      const cevap = await fetch("/api/admin/giris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sifre }),
      });
      const veri = (await cevap.json()) as { success?: boolean; error?: { message?: string } };
      if (!cevap.ok || !veri.success) {
        setHata(veri.error?.message ?? "Giriş yapılamadı.");
        setMesgul(false);
        return;
      }
      window.location.reload();
    } catch {
      setHata("Bağlantı kurulamadı. Tekrar dene.");
      setMesgul(false);
    }
  }

  return (
    <form className="card form-grid buyuk-form admin-giris" onSubmit={gir}>
      <h1 className="section-title">Astrova Yönetim</h1>
      <div className="field">
        <label htmlFor="admin-sifre">Şifre</label>
        <input
          id="admin-sifre"
          type="password"
          autoComplete="current-password"
          value={sifre}
          onChange={(event) => setSifre(event.target.value)}
          required
        />
      </div>
      {hata ? (
        <p className="message--error" role="alert">
          {hata}
        </p>
      ) : null}
      <button className="button button--block" type="submit" disabled={mesgul || !sifre}>
        {mesgul ? "Giriliyor…" : "Giriş"}
      </button>
    </form>
  );
}
