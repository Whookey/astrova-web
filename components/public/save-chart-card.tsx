"use client";

import { useState } from "react";
import { track } from "@/lib/analytics/track";

// Hesaplanmış haritanın altında duran "bunu bana gönder" kartı.
//
// Adres formda zaten isteniyor ama orada hiçbir şey henüz olmamış: ziyaretçi
// haritasını görmemiş, adresini ne için verdiğini bilmiyor ve alan sayfanın en
// görünmez yerinde duruyor. Sonuç, e-posta listesinde tek bir kayıt.
//
// Aynı soru sonucun altında sorulduğunda somut bir şeyin karşılığı oluyor:
// ekranda duran bu harita, bu adrese. Sayfa kapandığında sonucun kaybolacağı
// da doğru ve söylenmeye değer — asıl ikna eden şey o.
//
// Günlük bülten ayrı ve işaretsiz bir kutu. Haritayı göndermeye razı olmak
// pazarlama iznine dönüştürülemez: hizmetin kendisiyle birlikte alınan bir
// onay, onay değildir. İşaretsiz kutu daha az abone getiriyor; şikâyet ve spam
// işaretlemesi getirmemesi bu farkın karşılığı.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Props = {
  /** Hesaplanan haritayı e-postaya gönderen çağrı; formdaki akışla aynısı. */
  onSend: (email: string) => Promise<void> | void;
  /** Kayıt hangi sayfadan geldi — hangi sayfanın çevirdiğini görebilmek için. */
  source: "natal" | "compatibility";
  /** Bültende kişiselleştirme için, biliniyorsa. */
  zodiacSign?: string;
  title?: string;
  description?: string;
};

export function SaveChartCard({
  onSend,
  source,
  zodiacSign,
  title = "Haritanı kaybetme",
  description =
    "Sayfayı kapattığında bu sonuç kaybolur. Adresini yaz, haritanın bir kopyasını e-postana gönderelim — hesap açmana gerek yok.",
}: Readonly<Props>) {
  const [email, setEmail] = useState("");
  const [subscribe, setSubscribe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const address = email.trim().toLowerCase();
  const valid = EMAIL_PATTERN.test(address);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) {
      setError("E-posta adresi geçerli görünmüyor.");
      return;
    }

    setBusy(true);
    setError(null);

    // Bülten kaydı haritanın gönderilmesini bekletmiyor ve bekletemez: liste
    // kaydı başarısız olsa bile kişi istediği şeyi — haritasını — almalı.
    if (subscribe) {
      void fetch("/api/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: address, source, zodiacSign }),
      })
        .then(() => track("newsletter_signup", { calculator: source }))
        .catch(() => {});
    }

    try {
      await onSend(address);
      setDone(true);
    } catch {
      setError("Gönderilemedi. Birazdan tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className="card newsletter newsletter--done">
        <h2 className="section-title">Gönderildi</h2>
        <p className="page-copy">
          Haritanın kopyası <strong>{address}</strong> adresine yola çıktı. Gelen kutunda
          yoksa spam klasörüne de bak.
          {subscribe ? " Günlük yorumun da aynı adrese gelecek." : ""}
        </p>
      </section>
    );
  }

  return (
    <section className="card newsletter">
      <h2 className="section-title">{title}</h2>
      <p className="page-copy">{description}</p>

      <form className="newsletter__form" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor={`save-chart-${source}`}>
          E-posta adresin
        </label>
        <input
          id={`save-chart-${source}`}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="ornek@eposta.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setError(null);
          }}
          disabled={busy}
          required
        />
        <button className="button" type="submit" disabled={busy || !valid}>
          {busy ? "Gönderiliyor…" : "Gönder"}
        </button>
      </form>

      <label className="checkbox-row" htmlFor={`save-chart-sub-${source}`}>
        <input
          id={`save-chart-sub-${source}`}
          type="checkbox"
          checked={subscribe}
          onChange={(event) => setSubscribe(event.target.checked)}
        />
        <span className="tiny-copy">
          Ayrıca her sabah günlük burç yorumumu da gönderin. İstediğim an tek tıkla çıkarım.
        </span>
      </label>

      {error ? (
        <p className="message--error" role="alert">
          {error}
        </p>
      ) : null}

      <p className="tiny-copy">
        Adresin yalnızca bunun için kullanılır. Spam yok, üçüncü tarafa verilmez.
      </p>
    </section>
  );
}
