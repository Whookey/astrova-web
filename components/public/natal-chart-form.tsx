"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { cityOptions } from "@/lib/astrology/ascendant";
import {
  buildNatalChart,
  formatDegree,
  houseMeaningTr,
  planetNameTr,
  planetSymbol,
  type NatalChart,
} from "@/lib/astrology/natal";
import { signNameTr, signSymbol } from "@/lib/content/astro-basics";
import { buildNatalReading } from "@/lib/content/natal-interpretation";
import { NatalWheel } from "./natal-wheel";
import { NewsletterSignup } from "./newsletter-signup";

// Everything here runs in the browser. The ephemeris is a few hundred lines of
// pure arithmetic, so there is no reason to round-trip to a server: the chart
// appears instantly, costs nothing to serve and cannot be abused.

const currentYear = new Date().getFullYear();

export function NatalChartForm() {
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [cityName, setCityName] = useState(cityOptions[0].name);
  const [chart, setChart] = useState<NatalChart | null>(null);
  const [error, setError] = useState<string | null>(null);

  const city = useMemo(
    () => cityOptions.find((item) => item.name === cityName) ?? cityOptions[0],
    [cityName],
  );

  const canSubmit = birthDate.length === 10 && (timeUnknown || birthTime.length >= 4);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const [year, month, day] = birthDate.split("-").map(Number);
    if (!year || !month || !day || year < 1900 || year > currentYear) {
      setError("Geçerli bir doğum tarihi gir (1900 ve sonrası).");
      return;
    }

    const [hour, minute] = timeUnknown ? [12, 0] : birthTime.split(":").map(Number);

    try {
      setChart(
        buildNatalChart({
          year,
          month,
          day,
          hour: hour ?? 12,
          minute: minute ?? 0,
          latitude: city.latitude,
          longitude: city.longitude,
          hasBirthTime: !timeUnknown,
        }),
      );
    } catch {
      setError("Harita hesaplanamadı. Bilgileri kontrol edip tekrar dene.");
    }
  }

  const reading = chart ? buildNatalReading(chart) : [];

  return (
    <div className="page-stack">
      <form className="card form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="birthDate">Doğum tarihi</label>
          <input
            id="birthDate"
            type="date"
            min="1900-01-01"
            max={new Date().toISOString().slice(0, 10)}
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="birthTime">Doğum saati</label>
          <input
            id="birthTime"
            type="time"
            value={birthTime}
            onChange={(event) => setBirthTime(event.target.value)}
            disabled={timeUnknown}
            required={!timeUnknown}
          />
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={timeUnknown}
              onChange={(event) => setTimeUnknown(event.target.checked)}
            />
            <span>Doğum saatimi bilmiyorum</span>
          </label>
          {timeUnknown ? (
            <p className="field-hint">
              Saat olmadan gezegenlerin burçları hesaplanır, ancak yükselen burç, MC ve ev
              yerleşimleri hesaplanamaz — bunlar tamamen saate bağlıdır.
            </p>
          ) : (
            <p className="field-hint">
              Nüfus cüzdanında yazan saati kullan. 4 dakikalık sapma yükseleni yaklaşık 1°
              kaydırır.
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="city">Doğum şehri</label>
          <select id="city" value={cityName} onChange={(event) => setCityName(event.target.value)}>
            {cityOptions.map((option) => (
              <option key={option.name} value={option.name}>
                {option.name}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <p className="message--error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="button-row">
          <button className="button" type="submit" disabled={!canSubmit}>
            Haritamı hesapla
          </button>
        </div>
      </form>

      {chart ? (
        <>
          <section className="card page-stack" id="sonuc">
            <h2 className="section-title">Doğum haritan</h2>

            <div className="natal-layout">
              <NatalWheel chart={chart} />

              <div className="natal-summary">
                {chart.hasBirthTime ? (
                  <div className="natal-big-three">
                    <div className="natal-big-three__item">
                      <span className="tiny-copy">Güneş</span>
                      <strong>
                        {signSymbol[chart.planets[0].sign]} {signNameTr[chart.planets[0].sign]}
                      </strong>
                    </div>
                    <div className="natal-big-three__item">
                      <span className="tiny-copy">Ay</span>
                      <strong>
                        {signSymbol[chart.planets[1].sign]} {signNameTr[chart.planets[1].sign]}
                      </strong>
                    </div>
                    <div className="natal-big-three__item">
                      <span className="tiny-copy">Yükselen</span>
                      <strong>
                        {signSymbol[chart.ascendant.sign]} {signNameTr[chart.ascendant.sign]}
                      </strong>
                    </div>
                  </div>
                ) : null}

                <table className="natal-table">
                  <thead>
                    <tr>
                      <th>Gezegen</th>
                      <th>Burç</th>
                      <th>Derece</th>
                      {chart.hasBirthTime ? <th>Ev</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {chart.planets.map((planet) => (
                      <tr key={planet.planet}>
                        <td>
                          <span aria-hidden="true">{planetSymbol[planet.planet]}</span>{" "}
                          {planetNameTr[planet.planet]}
                          {planet.retrograde ? <span className="natal-retro" title="Retrograd"> R</span> : null}
                        </td>
                        <td>{signNameTr[planet.sign]}</td>
                        <td>{formatDegree(planet.degreeInSign)}</td>
                        {chart.hasBirthTime ? <td>{planet.house}</td> : null}
                      </tr>
                    ))}
                    {chart.hasBirthTime ? (
                      <>
                        <tr className="natal-table__angle">
                          <td>Yükselen (AS)</td>
                          <td>{signNameTr[chart.ascendant.sign]}</td>
                          <td>{formatDegree(chart.ascendant.degreeInSign)}</td>
                          <td>1</td>
                        </tr>
                        <tr className="natal-table__angle">
                          <td>Tepe noktası (MC)</td>
                          <td>{signNameTr[chart.midheaven.sign]}</td>
                          <td>{formatDegree(chart.midheaven.degreeInSign)}</td>
                          <td>10</td>
                        </tr>
                      </>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>

            {chart.hasBirthTime && chart.ascendant.nearCusp ? (
              <p className="field-hint">
                Yükselenin burç sınırına çok yakın. Doğum saatin birkaç dakika şaşarsa yükselen
                burcun değişebilir.
              </p>
            ) : null}
          </section>

          {reading.map((section) => (
            <section key={section.heading} className="card page-stack">
              <h2 className="section-title">{section.heading}</h2>
              <p className="page-copy">{section.body}</p>
            </section>
          ))}

          {chart.hasBirthTime ? (
            <section className="card page-stack">
              <h2 className="section-title">Ev yerleşimlerin</h2>
              <div className="chip-grid">
                {chart.planets
                  .filter((planet) => planet.house > 0)
                  .map((planet) => (
                    <span key={planet.planet} className="meta-chip">
                      {planetNameTr[planet.planet]} → {planet.house}. ev ({houseMeaningTr[planet.house]})
                    </span>
                  ))}
              </div>
              <p className="tiny-copy">
                Ev sistemi: Tam Burç (Whole Sign). Yükselen burcunun tamamı 1. ev, sonraki burç 2.
                ev olacak şekilde ilerler.
              </p>
            </section>
          ) : null}

          <NewsletterSignup
            source="natal"
            title="Haritanın detaylı yorumunu e-postana gönderelim"
            description="Bu sayfadaki özet ücretsiz. Gezegenlerinin ev ve açı yorumlarını içeren ayrıntılı okumayı hazırladığımızda ilk sana göndeririz — ayrıca her sabah burç yorumun."
          />

          <section className="pub-section">
            <h2 className="section-title">Sonraki adım</h2>
            <div className="chip-grid">
              <Link className="chip-link" href={`/horoscope/daily/${chart.planets[0].sign}`}>
                Güneş burcunun günlük yorumu
              </Link>
              <Link className="chip-link" href={`/compatibility/${chart.planets[0].sign}`}>
                Güneş burcunun uyum tablosu
              </Link>
              <Link className="chip-link" href="/yukselen-burc-hesaplama">
                Yükselen burç hesaplama
              </Link>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
