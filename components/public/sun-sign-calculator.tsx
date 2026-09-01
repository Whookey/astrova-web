"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { track } from "@/lib/analytics/track";
import { haritaBaglantisi } from "@/lib/astrology/harita-baglantisi";
import {
  elementTr,
  modalityTr,
  signDateRangeTr,
  signElement,
  signModality,
  signNameTr,
  signRuler,
  signSymbol,
} from "@/lib/content/astro-basics";
import { getZodiacSignFromBirthDate } from "@/lib/supabase/auth";
import type { ZodiacSign } from "@/lib/domain/astrova";

export function SunSignCalculator() {
  const [value, setValue] = useState("");
  const [result, setResult] = useState<ZodiacSign | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("calculator_started", { calculator: "sun" });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!value) {
      setError("Doğum tarihini seç.");
      setResult(null);
      return;
    }

    try {
      // Reuses the same date→sign mapping the sign-up flow uses, so the
      // calculator can never disagree with the sign on a user's profile.
      setResult(getZodiacSignFromBirthDate(value));
      markStarted();
      track("calculator_completed", { calculator: "sun", has_birth_time: false });
    } catch {
      setError("Doğum tarihini kontrol et.");
      setResult(null);
    }
  }

  return (
    <div className="page-stack">
      <form className="picker-card" onSubmit={handleSubmit}>
        <div className="picker-card__fields">
          <div className="field">
            <label htmlFor="birth-date">Doğum tarihin</label>
            <input
              id="birth-date"
              type="date"
              value={value}
              max="2030-12-31"
              min="1920-01-01"
              onChange={(event) => {
                markStarted();
                setValue(event.target.value);
              }}
            />
          </div>
        </div>
        <button className="button button--block" type="submit">
          Burcumu Hesapla
        </button>
      </form>

      {error ? (
        <p className="message--error" role="alert">
          {error}
        </p>
      ) : null}

      {result ? (
        <section className="result-card" aria-live="polite">
          <span className="result-card__symbol" aria-hidden="true">
            {signSymbol[result]}
          </span>
          <div className="result-card__body">
            <span className="eyebrow">Güneş burcun</span>
            <h2 className="result-card__title">{signNameTr[result]}</h2>
            <p className="tiny-copy">
              {signDateRangeTr[result]} · {elementTr[signElement[result]]} ·{" "}
              {modalityTr[signModality[result]]} · Yönetici gezegen: {signRuler[result]}
            </p>
            {/* Gunes burcu, dogum tarihinden cikan tek bir satir. Tarihi
                zaten yazmis olan kisiye asil sunulacak sey haritanin kendisi:
                tarih yaninda gidiyor, karsida yalnizca saat ve sehir kaliyor. */}
            <p className="page-copy">
              Güneş burcun haritandaki on yerleşimden biri. Ay&apos;ın, Merkür&apos;ün ve
              yükselenin bambaşka burçlarda olabilir — doğum saatini ve şehrini eklersen
              haritanın tamamını ücretsiz görürsün.
            </p>

            {/* Tek dugme. Ikinci bir "hayalet" dugme, ziyaretcinin gozunde
                birinciyle esit agirlikta duruyor ve sonucu yeni gormus birine
                iki yon birden gosteriyordu. Digerleri metin bagi olarak
                asagida: kaybolmadilar, sadece secim olmaktan ciktilar. */}
            <div className="inline-actions">
              <Link
                className="button"
                href={haritaBaglantisi({ birthDate: value, birthTime: "", cityName: "" })}
              >
                Doğum Haritamı Ücretsiz Çıkar
              </Link>
            </div>

            <p className="tiny-copy">
              <Link href={`/horoscope/daily/${result}`}>Bugünkü yorumun</Link> ·{" "}
              <Link href={`/zodiac/${result}`}>{signNameTr[result]} özellikleri</Link> ·{" "}
              <Link href={`/compatibility/${result}`}>uyum tablosu</Link>
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
