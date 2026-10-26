"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cityOptions, DEFAULT_CITY_NAME, findCity } from "@/lib/astrology/cities";
import { girdiOku } from "@/lib/astrology/harita-baglantisi";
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
import { track } from "@/lib/analytics/track";
import { NatalReportOffer, type PaidReportConfig } from "./natal-report-offer";
import { useSatinAlma } from "./use-satin-alma";
import { DmTeklifi } from "./dm-teklifi";
import {
  DogumSaatiSecici,
  DogumTarihiSecici,
  SAAT_TAM,
  TARIH_TAM,
  tarihGecerli,
} from "./dogum-secici";

// The chart is computed in the browser. The ephemeris is a few hundred lines of
// pure arithmetic, so a round trip would only add latency: the result appears
// on the same tick as the click, costs nothing to serve and exposes no endpoint
// worth abusing.
//
// Ekim 2026 sadeleştirmesi: sitenin asıl kitlesi Reels'ten gelen, teknolojiyle
// arası iyi olmayan, kart bilgisi yazmak istemeyen kişiler. Sonuç ekranında
// dört ayrı satış yüzeyi vardı (üstte hızlı satın alma kutusu, sabit şerit,
// alttaki kart, e-posta kutusu) ve ziyaretçi hiçbirini anlamadan çıkıyordu.
// Şimdi sonuç ekranı haritanın kendisi; altında tek bir istek var — Instagram'dan
// mesaj — ve kartla satın alma, açılınca görünen ikinci yol olarak duruyor.

type Props = {
  paidReport: PaidReportConfig;
  /**
   * Hesapla dugmesinin metni. Ana sayfada sayfanin tek birincil eylemi bu
   * dugme.
   */
  submitLabel?: string;
};

export function NatalChartForm({ paidReport, submitLabel = "Haritamı Göster" }: Props) {
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [cityName, setCityName] = useState(DEFAULT_CITY_NAME);
  const [chart, setChart] = useState<NatalChart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sozlesmeOnayi, setSozlesmeOnayi] = useState(false);

  const siparis = useSatinAlma({
    urun: "natal",
    fiyat: paidReport.price,
    currency: paidReport.currency,
  });

  const resultRef = useRef<HTMLDivElement | null>(null);
  // Baslama bir kez sayilir: her secim ayri bir olay olsaydi tamamlanma
  // orani anlamsizlasirdi.
  const startedRef = useRef(false);

  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("calculator_started", { calculator: "natal" });
  }

  const canSubmit = TARIH_TAM.test(birthDate) && (timeUnknown || SAAT_TAM.test(birthTime));

  // Hesaplamanin kendisi, hangi yoldan cagrildigindan bagimsiz: form ya da
  // yukselen burc hesaplayicisindan gelen dolu adres.
  const hesapla = useCallback(
    (girdi: {
      birthDate: string;
      birthTime: string;
      cityName: string;
      hasBirthTime: boolean;
      /** Kopruden geldiyse: baslama olayi orada zaten sayildi. */
      kaynak?: "form" | "kopru";
    }): boolean => {
      const [year, month, day] = girdi.birthDate.split("-").map(Number);
      if (!tarihGecerli(girdi.birthDate) || year < 1900 || year > new Date().getFullYear()) {
        setError("Bu tarih takvimde yok. Günü ve ayı kontrol eder misin?");
        return false;
      }

      const [hour, minute] = girdi.hasBirthTime
        ? girdi.birthTime.split(":").map(Number)
        : [12, 0];
      const city = findCity(girdi.cityName);

      let computed: NatalChart;
      try {
        computed = buildNatalChart({
          year,
          month,
          day,
          hour: hour ?? 12,
          minute: minute ?? 0,
          latitude: city.latitude,
          longitude: city.longitude,
          hasBirthTime: girdi.hasBirthTime,
        });
      } catch {
        setError("Harita hesaplanamadı. Bilgileri kontrol edip tekrar dene.");
        return false;
      }

      setChart(computed);
      if (!startedRef.current) {
        startedRef.current = true;
        track("calculator_started", { calculator: "natal" });
      }
      track("calculator_completed", {
        calculator: "natal",
        has_birth_time: girdi.hasBirthTime,
        placement: girdi.kaynak === "kopru" ? "kopru" : "form",
      });
      track("chart_viewed", { calculator: "natal", has_birth_time: girdi.hasBirthTime });

      // On a phone the form fills the viewport, so without this the result is
      // rendered entirely below the fold and the click looks like it did nothing.
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      return true;
    },
    [],
  );

  // Kopruden gelen ziyaretci: alanlar dolu geliyor ve ucu de gecerliyse
  // harita kendiliginde ciziliyor. Okuma tek seferlik; sonradan alan
  // degistiren ziyaretcinin yazdigini adres cubugundaki eski deger ezmemeli.
  const kopruOkunduRef = useRef(false);
  useEffect(() => {
    function adrestekiGirdiyiAl() {
      if (kopruOkunduRef.current) return;
      kopruOkunduRef.current = true;

      const girdi = girdiOku(new URLSearchParams(window.location.search));
      if (!girdi) return;

      if (girdi.birthDate) setBirthDate(girdi.birthDate);
      if (girdi.birthTime) setBirthTime(girdi.birthTime);
      setCityName(girdi.cityName);

      if (!girdi.tam) return;
      hesapla({
        birthDate: girdi.birthDate,
        birthTime: girdi.birthTime,
        cityName: girdi.cityName,
        hasBirthTime: true,
        kaynak: "kopru",
      });
    }

    adrestekiGirdiyiAl();
  }, [hesapla]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    markStarted();
    hesapla({
      birthDate,
      birthTime,
      cityName,
      hasBirthTime: !timeUnknown,
      kaynak: "form",
    });
  }

  const reading = chart ? buildNatalReading(chart) : [];

  return (
    <div className="page-stack">
      <form className="card form-grid buyuk-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="birthDate">Doğum günün</label>
          <DogumTarihiSecici
            id="birthDate"
            value={birthDate}
            onChange={(next) => {
              markStarted();
              setError(null);
              setBirthDate(next);
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="birthTime">Doğum saatin</label>
          <DogumSaatiSecici
            id="birthTime"
            value={birthTime}
            disabled={timeUnknown}
            onChange={setBirthTime}
          />
        </div>

        <label className="checkbox-row" htmlFor="timeUnknown">
          <input
            id="timeUnknown"
            type="checkbox"
            checked={timeUnknown}
            onChange={(event) => setTimeUnknown(event.target.checked)}
          />
          <span>Doğum saatimi bilmiyorum</span>
        </label>

        <p className="field-hint">
          {timeUnknown
            ? "Sorun değil — saat olmadan da haritanın çoğu çıkar."
            : "Nüfus cüzdanındaki saati seçmen yeterli."}
        </p>

        <div className="field">
          <label htmlFor="city">Doğduğun şehir</label>
          <select
            id="city"
            value={cityName}
            onChange={(event) => setCityName(event.target.value)}
          >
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
          <button className="button button--block" type="submit" disabled={!canSubmit}>
            {submitLabel}
          </button>
        </div>

        <ul className="form-trust">
          <li>Ücretsiz</li>
          <li>Üyelik yok</li>
          <li>Hemen ekranda</li>
        </ul>
      </form>

      <div ref={resultRef} />

      {chart ? (
        <>
          <section className="card page-stack" id="sonuc" aria-live="polite">
            <h2 className="section-title">İşte doğum haritan</h2>

            {/* Üç büyük yerleşim en üstte ve tek cümleyle: astroloji bilmeyen
                biri için haritanın geri kalanından önce tanıdık gelen kısım. */}
            <div className="natal-big-three">
              <div className="natal-big-three__item">
                <span className="tiny-copy">Güneş burcun</span>
                <strong>
                  {signSymbol[chart.planets[0].sign]} {signNameTr[chart.planets[0].sign]}
                </strong>
              </div>
              <div className="natal-big-three__item">
                <span className="tiny-copy">Ay burcun</span>
                <strong>
                  {signSymbol[chart.planets[1].sign]} {signNameTr[chart.planets[1].sign]}
                </strong>
              </div>
              {chart.hasBirthTime ? (
                <div className="natal-big-three__item">
                  <span className="tiny-copy">Yükselenin</span>
                  <strong>
                    {signSymbol[chart.ascendant.sign]} {signNameTr[chart.ascendant.sign]}
                  </strong>
                </div>
              ) : null}
            </div>

            <div className="natal-layout">
              <NatalWheel chart={chart} />

              <div className="natal-summary">
                <div className="natal-table-scroll">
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
                            {planet.retrograde ? (
                              <span className="natal-retro" title="Retrograd">
                                {" "}
                                R
                              </span>
                            ) : null}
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
            </div>

            {chart.hasBirthTime && chart.ascendant.nearCusp ? (
              <p className="field-hint">
                Yükselenin burç sınırına çok yakın. Doğum saatin birkaç dakika şaşarsa yükselen
                burcun değişebilir.
              </p>
            ) : null}
          </section>

          {reading.map((section) => (
            <section key={section.heading} className="card page-stack natal-reading">
              <h2 className="section-title">{section.heading}</h2>
              <p className="page-copy">{section.body}</p>
            </section>
          ))}

          {chart.hasBirthTime ? (
            <section className="card page-stack natal-reading">
              <h2 className="section-title">Ev yerleşimlerin</h2>
              <div className="chip-grid">
                {chart.planets
                  .filter((planet) => planet.house > 0)
                  .map((planet) => (
                    <span key={planet.planet} className="meta-chip">
                      {planetNameTr[planet.planet]} → {planet.house}. ev (
                      {houseMeaningTr[planet.house]})
                    </span>
                  ))}
              </div>
            </section>
          ) : null}

          {/* Sonucun altındaki tek istek. */}
          <DmTeklifi vurgulu />

          {/* Kartla satın alma kalktı değil, ikinci yol oldu: kapalı başlıyor
              ve açan kişi aynı satış kartını eksiksiz görüyor. */}
          {paidReport.enabled ? (
            <details className="kartla-al">
              <summary>Kartla hemen satın almak istersen</summary>
              <NatalReportOffer
                config={paidReport}
                chart={chart}
                accepted={sozlesmeOnayi}
                onAccepted={setSozlesmeOnayi}
                durum={siparis}
                payload={{
                  email: "",
                  birthDate,
                  birthTime: timeUnknown ? "" : birthTime,
                  cityName,
                  hasBirthTime: !timeUnknown,
                }}
              />
            </details>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
