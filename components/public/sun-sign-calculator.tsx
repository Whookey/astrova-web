"use client";

import Link from "next/link";
import { useState } from "react";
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
              onChange={(event) => setValue(event.target.value)}
            />
          </div>
        </div>
        <button className="button" type="submit">
          Burcumu hesapla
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
            <div className="inline-actions">
              <Link className="button" href={`/horoscope/daily/${result}`}>
                Bugünkü yorumun
              </Link>
              <Link className="button--ghost" href={`/zodiac/${result}`}>
                Burç özellikleri
              </Link>
              <Link className="button--ghost" href={`/compatibility/${result}`}>
                Uyum tablosu
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
