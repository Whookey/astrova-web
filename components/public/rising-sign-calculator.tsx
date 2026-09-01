"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { calculateAscendant, type AscendantResult } from "@/lib/astrology/ascendant";
import { cityOptions, DEFAULT_CITY_NAME, findCity } from "@/lib/astrology/cities";
import { haritaBaglantisi } from "@/lib/astrology/harita-baglantisi";
import { track } from "@/lib/analytics/track";
import {
  elementTr,
  modalityTr,
  signElement,
  signModality,
  signNameTr,
  signRuler,
  signSymbol,
} from "@/lib/content/astro-basics";

// Bu hesaplayici, dogum haritasinin ihtiyac duydugu uc bilgiyi de topluyor:
// tarih, saat, sehir. Sonuc ekrani bunlari kullanmadan ziyaretciyi icerik
// sayfalarina yolluyordu; yani hunideki en degerli girdi tam toplandigi anda
// dusuyor, ayni kisi haritasini gormek istediginde uc alani bastan
// dolduruyordu. Sonuctaki asil dugme artik o uc alani yaninda goturuyor.
export function RisingSignCalculator() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [city, setCity] = useState(DEFAULT_CITY_NAME);
  const [result, setResult] = useState<AscendantResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef(false);

  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("calculator_started", { calculator: "rising" });
  }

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
    markStarted();
    track("calculator_completed", { calculator: "rising", has_birth_time: true });

    // Telefonda form ekrani dolduruyor; kaydirilmazsa sonuc tamamen katlanin
    // altinda ciziliyor ve tiklama hicbir sey yapmamis gibi gorunuyor.
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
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
              onChange={(event) => {
                markStarted();
                setDate(event.target.value);
              }}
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
        <button className="button button--block" type="submit">
          Yükselen Burcumu Hesapla
        </button>
      </form>

      {error ? (
        <p className="message--error" role="alert">
          {error}
        </p>
      ) : null}

      <div ref={resultRef} />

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
            {/* Yukselen haritanin birinci evi, tamami degil. Bu kisi tarihi,
                saati ve sehri zaten yazdi: haritanin tamamini gormesi icin
                doldurmasi gereken hicbir alan kalmadi, bir tiklama yeterli. */}
            <p className="page-copy">
              Yükselenin haritanın nereden başladığını söyler. On gezegenin hangi burçta ve
              hangi yaşam alanında olduğunu da aynı üç bilgiyle hesaplıyoruz — yeniden bir şey
              yazman gerekmiyor.
            </p>

            <div className="inline-actions">
              {/* Tiklamanin kendisi burada olculmuyor: koprunun karsi ucu,
                  varan kisiyi `calculator_completed` + placement:"kopru" ile
                  zaten sayiyor. Tiklamayi ayrica saymak, ucretsiz bir araca
                  giden bagi premium CTA metrigine yazmak olurdu. */}
              <Link
                className="button"
                href={haritaBaglantisi({ birthDate: date, birthTime: time, cityName: city })}
              >
                Doğum Haritamı Ücretsiz Gör
              </Link>
            </div>

            <p className="tiny-copy">
              <Link href={`/horoscope/daily/${result.sign}`}>
                Yükselenine göre günlük yorum
              </Link>{" "}
              ·{" "}
              <Link href={`/zodiac/${result.sign}`}>
                Yükselen {signNameTr[result.sign]} özellikleri
              </Link>
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
