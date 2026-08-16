"use client";

import Link from "next/link";
import { useState } from "react";
import { calculateAscendant, type AscendantResult } from "@/lib/astrology/ascendant";
import { cityOptions, DEFAULT_CITY_NAME, findCity } from "@/lib/astrology/cities";
import {
  elementTr,
  modalityTr,
  signElement,
  signModality,
  signNameTr,
  signRuler,
  signSymbol,
} from "@/lib/content/astro-basics";

export function RisingSignCalculator() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [city, setCity] = useState(DEFAULT_CITY_NAME);
  const [result, setResult] = useState<AscendantResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!date || !time) {
      setError("Yükselen burç için doğum tarihi ve saati gerekir.");
      setResult(null);
      return;
    }

    const [year, month, day] = date.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    const selected = findCity(city);

    if (!year || !month || !day || Number.isNaN(hour) || Number.isNaN(minute)) {
      setError("Tarih ve saat bilgisini kontrol et.");
      setResult(null);
      return;
    }

    setResult(
      calculateAscendant({
        year,
        month,
        day,
        hour,
        minute,
        latitude: selected.latitude,
        longitude: selected.longitude,
      }),
    );
  }

  return (
    <div className="page-stack">
      <form className="picker-card picker-card--stack" onSubmit={handleSubmit}>
        <div className="picker-card__fields picker-card__fields--triple">
          <div className="field">
            <label htmlFor="rising-date">Doğum tarihin</label>
            <input
              id="rising-date"
              type="date"
              value={date}
              min="1920-01-01"
              max="2030-12-31"
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rising-time">Doğum saatin</label>
            <input
              id="rising-time"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rising-city">Doğum yerin</label>
            <select
              id="rising-city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
            >
              {cityOptions.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button className="button" type="submit">
          Yükselen burcumu hesapla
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
            {signSymbol[result.sign]}
          </span>
          <div className="result-card__body">
            <span className="eyebrow">Yükselen burcun</span>
            <h2 className="result-card__title">{signNameTr[result.sign]}</h2>
            <p className="tiny-copy">
              {result.degreeInSign.toFixed(1)}° {signNameTr[result.sign]} ·{" "}
              {elementTr[signElement[result.sign]]} · {modalityTr[signModality[result.sign]]} ·
              Yönetici gezegen: {signRuler[result.sign]}
            </p>
            {result.nearCusp ? (
              <p className="message--info" role="status">
                Sonuç burç sınırına çok yakın ({result.degreeInSign.toFixed(1)}°). Doğum saatinde
                birkaç dakikalık fark bile yükselen burcu değiştirebilir; saatini nüfus kayıt
                belgenden doğrulaman önerilir.
              </p>
            ) : null}
            <div className="inline-actions">
              <Link className="button" href={`/horoscope/daily/${result.sign}`}>
                Yükselenine göre günlük yorum
              </Link>
              <Link className="button--ghost" href={`/zodiac/${result.sign}`}>
                {signNameTr[result.sign]} özellikleri
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
