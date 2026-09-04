"use client";

import { useRef, useState } from "react";
import { cityOptions, DEFAULT_CITY_NAME, findCity } from "@/lib/astrology/cities";
import {
  aspectNameTr,
  buildNatalChart,
  houseMeaningTr,
  planetNameTr,
  type NatalChart,
} from "@/lib/astrology/natal";
import { buildSynastry, highlightAspects } from "@/lib/astrology/synastry";
import { signNameTr, signSymbol } from "@/lib/content/astro-basics";
import { track } from "@/lib/analytics/track";
import { SynastryReportOffer, type SynastryOfferConfig } from "./synastry-report-offer";
import { StickyOfferCta } from "./sticky-offer-cta";

// İki haritanın karşılaştırması, tarayıcıda.
//
// Doğum haritası formundaki karar burada da geçerli ve burada daha da doğru:
// efemeris birkaç yüz satırlık saf aritmetik, iki harita hesaplamak bir
// haritayı hesaplamaktan ölçülebilir biçimde farklı değil. Sunucuya gitmek
// yalnızca gecikme eklerdi.
//
// Ücretsiz kısım bilerek eksiksiz: puan, açıların tamamı, ev bindirmeleri.
// Satılan şey bu listenin ne anlama geldiği — kesilmiş bir hesap değil.

const PERSONAL: ReadonlyArray<string> = ["sun", "moon", "venus", "mars", "saturn"];

type PersonState = {
  birthDate: string;
  birthTime: string;
  timeUnknown: boolean;
  cityName: string;
};

const EMPTY_PERSON: PersonState = {
  birthDate: "",
  birthTime: "",
  timeUnknown: false,
  cityName: DEFAULT_CITY_NAME,
};

type Props = {
  paidReport: SynastryOfferConfig;
};

function chartFor(person: PersonState): NatalChart {
  const city = findCity(person.cityName);
  const [year, month, day] = person.birthDate.split("-").map(Number);
  const [hour, minute] = person.timeUnknown
    ? [12, 0]
    : person.birthTime.split(":").map(Number);

  return buildNatalChart({
    year,
    month,
    day,
    hour: hour ?? 12,
    minute: minute ?? 0,
    latitude: city.latitude,
    longitude: city.longitude,
    hasBirthTime: !person.timeUnknown,
  });
}

function PersonFields({
  id,
  legend,
  value,
  onChange,
  onStart,
}: Readonly<{
  id: string;
  legend: string;
  value: PersonState;
  onChange: (next: PersonState) => void;
  onStart: () => void;
}>) {
  return (
    <fieldset className="form-grid">
      <legend className="eyebrow">{legend}</legend>

      <div className="natal-form__row">
        <div className="field">
          <label htmlFor={`${id}-date`}>Doğum tarihi</label>
          <input
            id={`${id}-date`}
            type="date"
            min="1900-01-01"
            max={new Date().toISOString().slice(0, 10)}
            value={value.birthDate}
            onChange={(event) => {
              onStart();
              onChange({ ...value, birthDate: event.target.value });
            }}
            required
          />
        </div>

        <div className="field">
          <label htmlFor={`${id}-time`}>Doğum saati</label>
          <input
            id={`${id}-time`}
            type="time"
            value={value.birthTime}
            onChange={(event) => onChange({ ...value, birthTime: event.target.value })}
            disabled={value.timeUnknown}
            required={!value.timeUnknown}
          />
        </div>
      </div>

      <label className="checkbox-row" htmlFor={`${id}-unknown`}>
        <input
          id={`${id}-unknown`}
          type="checkbox"
          checked={value.timeUnknown}
          onChange={(event) => onChange({ ...value, timeUnknown: event.target.checked })}
        />
        <span>Doğum saatini bilmiyorum</span>
      </label>

      <div className="field">
        <label htmlFor={`${id}-city`}>Doğum şehri</label>
        <select
          id={`${id}-city`}
          value={value.cityName}
          onChange={(event) => onChange({ ...value, cityName: event.target.value })}
        >
          {cityOptions.map((option) => (
            <option key={option.name} value={option.name}>
              {option.name}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

export function SynastryForm({ paidReport }: Props) {
  const [first, setFirst] = useState<PersonState>(EMPTY_PERSON);
  const [second, setSecond] = useState<PersonState>(EMPTY_PERSON);
  const [result, setResult] = useState<{ a: NatalChart; b: NatalChart } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resultRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef(false);

  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("calculator_started", { calculator: "synastry" });
  }

  const complete = (person: PersonState) =>
    person.birthDate.length === 10 && (person.timeUnknown || person.birthTime.length >= 4);
  const canSubmit = complete(first) && complete(second);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      setError("İki kişinin de doğum tarihini gir.");
      return;
    }

    setError(null);
    setResult({ a: chartFor(first), b: chartFor(second) });
    track("calculator_completed", { calculator: "synastry" });

    // Telefonda form ekranı doldurduğu için sonuç tamamen katlamanın altında
    // kalıyor ve tıklama hiçbir şey yapmamış gibi görünüyor.
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const synastry = result ? buildSynastry(result.a, result.b) : null;
  const highlights = synastry ? highlightAspects(synastry) : [];
  const bothHaveTime = result ? result.a.hasBirthTime && result.b.hasBirthTime : false;

  return (
    <div className="page-stack">
      <form className="card form-grid" onSubmit={handleSubmit}>
        <PersonFields
          id="synastry-a"
          legend="Birinci kişi"
          value={first}
          onChange={setFirst}
          onStart={markStarted}
        />

        <PersonFields
          id="synastry-b"
          legend="İkinci kişi"
          value={second}
          onChange={setSecond}
          onStart={markStarted}
        />

        {/* Uzun aciklama SSS'e birakildi: burada altisi da doldurulmus bir
            formun onunde duruyordu ve "yanlis mi yapiyorum" hissi veriyordu. */}
        <p className="field-hint">
          Saat bilinmiyorsa açılar yine hesaplanır; yalnızca ev bindirmeleri hesaplanamaz.
        </p>

        {/* E-posta alani kaldirildi. Alti alanlik bir formun yedincisiydi ve
            hicbir sey yapmiyordu: ucretsiz sonuc adres istemiyor, odemede adres
            zaten saglayicinin sayfasinda yaziliyor. Odeme API'si yolunda satis
            karti kendi alanini gosteriyor. */}

        {error ? (
          <p className="message--error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="button-row">
          <button className="button button--block" type="submit" disabled={!canSubmit}>
            Uyumumuzu Ücretsiz Hesapla
          </button>
        </div>

        <ul className="form-trust">
          <li>Ücretsiz ve eksiksiz</li>
          <li>Üyelik yok</li>
          <li>Sonuç birkaç saniyede</li>
        </ul>
      </form>

      <div ref={resultRef} />

      {result && synastry ? (
        <>
          <section className="card page-stack" id="sonuc" aria-live="polite">
            <h2 className="section-title">Aranızdaki açılar</h2>

            <div className="natal-big-three">
              <div className="natal-big-three__item">
                <span className="tiny-copy">Hesaplanan uyum</span>
                <strong>{synastry.score} / 100</strong>
              </div>
              <div className="natal-big-three__item">
                <span className="tiny-copy">Kolaylaştıran açı</span>
                <strong>{synastry.harmony}</strong>
              </div>
              <div className="natal-big-three__item">
                <span className="tiny-copy">Zorlayan açı</span>
                <strong>{synastry.tension}</strong>
              </div>
            </div>

            <p className="tiny-copy">
              Puan, iki harita arasındaki açıların ağırlıklı toplamıdır: kişisel gezegenler
              (Güneş, Ay, Venüs, Mars) ağır, kuşak gezegenleri (Uranüs, Neptün, Plüton) hafif
              sayılır — çünkü yaşıt iki kişide kuşak gezegenleri kaçınılmaz olarak açı yapar
              ve bu ilişki hakkında bir şey söylemez. Bir ölçüm, bir kader değil.
            </p>

            <div className="natal-form__row">
              <div>
                <span className="eyebrow">Birinci kişi</span>
                <p className="page-copy">
                  {signSymbol[result.a.planets[0].sign]} {signNameTr[result.a.planets[0].sign]}{" "}
                  Güneş · {signNameTr[result.a.planets[1].sign]} Ay
                  {result.a.hasBirthTime
                    ? ` · ${signNameTr[result.a.ascendant.sign]} yükselen`
                    : ""}
                </p>
              </div>
              <div>
                <span className="eyebrow">İkinci kişi</span>
                <p className="page-copy">
                  {signSymbol[result.b.planets[0].sign]} {signNameTr[result.b.planets[0].sign]}{" "}
                  Güneş · {signNameTr[result.b.planets[1].sign]} Ay
                  {result.b.hasBirthTime
                    ? ` · ${signNameTr[result.b.ascendant.sign]} yükselen`
                    : ""}
                </p>
              </div>
            </div>

            {highlights.length > 0 ? (
              <ul className="offer-card__list">
                {highlights.map((aspect) => (
                  <li key={`${aspect.a}-${aspect.b}-${aspect.kind}`}>
                    <strong>
                      Birinci kişinin {planetNameTr[aspect.a]} gezegeni — ikinci kişinin{" "}
                      {planetNameTr[aspect.b]} gezegeni
                    </strong>
                    : {aspectNameTr[aspect.kind].toLocaleLowerCase("tr")}, orb {aspect.orb}°
                  </li>
                ))}
              </ul>
            ) : (
              <p className="page-copy">
                İki harita arasında dar orbda belirgin bir açı çıkmadı. Bu bir kusur değil, bir
                bulgu: ilişki gezegen temasıyla değil, burç ve element uyumuyla kuruluyor
                demektir.
              </p>
            )}

            {bothHaveTime ? (
              <>
                <h3 className="section-title">Ev bindirmeleri</h3>
                <p className="tiny-copy">
                  Birinin gezegeni diğerinin hangi hayat alanına düşüyor — sinastride en somut
                  okunan şeylerden biri.
                </p>
                <ul className="offer-card__list">
                  {synastry.aInB
                    .filter((row) => PERSONAL.includes(row.planet))
                    .map((row) => (
                      <li key={`a-${row.planet}`}>
                        Birinci kişinin {planetNameTr[row.planet]} gezegeni, ikinci kişinin{" "}
                        {row.house}. evinde ({houseMeaningTr[row.house]})
                      </li>
                    ))}
                  {synastry.bInA
                    .filter((row) => PERSONAL.includes(row.planet))
                    .map((row) => (
                      <li key={`b-${row.planet}`}>
                        İkinci kişinin {planetNameTr[row.planet]} gezegeni, birinci kişinin{" "}
                        {row.house}. evinde ({houseMeaningTr[row.house]})
                      </li>
                    ))}
                </ul>
              </>
            ) : (
              <p className="tiny-copy">
                Ev bindirmeleri hesaplanamadı: en az birinin doğum saati girilmemiş.
              </p>
            )}
          </section>

          {/* Ucretsiz hesabi satistan ayiran esik.
              Dogum haritasi tarafiyla ayni: ziyaretcinin o anda kafasindaki
              soruyu sayfanin kendisi soruyor, boylece asagidaki kartin neden
              var oldugu aciklanmis oluyor. */}
          {paidReport.enabled ? (
            <div className="natal-bridge">
              <h2 className="natal-bridge__title">
                Puanı gördünüz. Peki bu ilişkide ne anlama geliyor?
              </h2>
              <p className="page-copy">
                Buraya kadarki her şey ücretsiz ve eksiksiz: uyum puanınız, açılarınızın
                listesi ve ev bindirmeleri. Eksik olan tek şey bunların günlük hayatta neye
                denk düştüğü — hangi ihtiyaç karşılanıyor, tekrar eden tartışmanın haritadaki
                karşılığı ne.
              </p>
            </div>
          ) : null}

          <SynastryReportOffer
            config={paidReport}
            payload={{
              email: "",
              birthDate: first.birthDate,
              birthTime: first.timeUnknown ? "" : first.birthTime,
              cityName: findCity(first.cityName).name,
              hasBirthTime: !first.timeUnknown,
              partnerBirthDate: second.birthDate,
              partnerBirthTime: second.timeUnknown ? "" : second.birthTime,
              partnerCityName: findCity(second.cityName).name,
              partnerHasBirthTime: !second.timeUnknown,
            }}
          />

          {paidReport.enabled ? (
            <StickyOfferCta
              targetId="iliski-teklif"
              label="İlişki analiziniz"
              price={paidReport.price}
              currency={paidReport.currency}
              calculator="synastry"
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
