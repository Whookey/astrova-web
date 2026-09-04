"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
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
import { SaveChartCard } from "./save-chart-card";
import { StickyOfferCta } from "./sticky-offer-cta";
import { OfferQuickBuy } from "./offer-quick-buy";
import { useSatinAlma } from "./use-satin-alma";
import { URUN } from "@/lib/content/urun";

// The chart is computed in the browser. The ephemeris is a few hundred lines of
// pure arithmetic, so a round trip would only add latency: the result appears
// on the same tick as the click, costs nothing to serve and exposes no endpoint
// worth abusing.
//
// The email is a separate, non-blocking concern. It goes out from the server —
// which recomputes the chart from validated input rather than trusting anything
// posted here — and its outcome never gates what is already on screen.

type DeliveryState = "idle" | "sending" | "sent" | "failed" | "unconfigured";

type Props = {
  paidReport: PaidReportConfig;
  /**
   * Hesapla dugmesinin metni. Ana sayfada sayfanin tek birincil eylemi bu
   * dugme; orada "Haritami Ucretsiz Cikar" diyor. /dogum-haritasi'nda sayfanin
   * kendi hero dugmesi zaten forma iniyor ve formun icindeki metnin bir kez
   * daha "ucretsiz" demesine gerek yok.
   */
  submitLabel?: string;
};

export function NatalChartForm({ paidReport, submitLabel = "Haritamı hesapla" }: Props) {
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [cityName, setCityName] = useState(DEFAULT_CITY_NAME);
  const [chart, setChart] = useState<NatalChart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<DeliveryState>("idle");
  // Mesafeli satış onayı sayfa seviyesinde: aynı sözleşme üç yerden
  // işaretlenebiliyor (üstteki hızlı satın alma kutusu, telefondaki şerit,
  // aşağıdaki tam kart) ve bir kez işaretlemek üçü için de geçerli.
  const [sozlesmeOnayi, setSozlesmeOnayi] = useState(false);

  // Sipariş durumu da tek: hızlı kutu ile sabit şerit aynı satın almanın iki
  // düğmesi. Ayrı durumlar tutsalardı biri "ödeme açılıyor" derken diğeri hâlâ
  // tıklanabilir kalır, tek alıcı için iki sipariş satırı doğardı.
  const siparis = useSatinAlma({
    urun: "natal",
    fiyat: paidReport.price,
    currency: paidReport.currency,
  });

  // Hızlı yol yalnızca ürün bağlantısı yolunda mümkün — iyzilink de o yol.
  // Shopier'in Ödeme API'si
  // imzalı formda alıcının adını ve adresini istiyor; iki alanı bir şeride ya
  // da tek dokunuşluk bir düğmeye sığdırmak onu ikinci bir forma çevirirdi.
  const hizliSatisMumkun = paidReport.enabled && !paidReport.requiresBuyerDetails;

  // Siparişin gövdesi, ekranda duran haritanın kendisi. Aşağıdaki tam kart
  // buna alıcının adını ve adresini de ekliyor; hızlı yolda ikisi de yok.
  function siparisGovdesi() {
    return {
      email: email.trim().toLowerCase(),
      birthDate,
      birthTime: timeUnknown ? "" : birthTime,
      cityName,
      hasBirthTime: !timeUnknown,
    };
  }

  const resultRef = useRef<HTMLDivElement | null>(null);
  // Baslama bir kez sayilir: her tus vurusu ayri bir olay olsaydi tamamlanma
  // orani anlamsizlasirdi.
  const startedRef = useRef(false);

  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("calculator_started", { calculator: "natal" });
  }

  // Formda ucretsiz sonuca giden en kisa yol disinda hicbir sey yok: tarih,
  // saat, sehir. E-posta alani buradan kaldirildi -- ziyaretci haritasini
  // gormeden adres istemek, asil gorevin yaninda ikinci bir karar aciyordu ve
  // o kararin karsiligi henuz ortada yoktu. Ayni soru sonucun altinda, ekranda
  // duran somut bir seyin karsiligi olarak soruluyor (SaveChartCard).
  const canSubmit = birthDate.length === 10 && (timeUnknown || birthTime.length >= 4);

  const deliverByEmail = useCallback(
    async (payload: {
      email: string;
      birthDate: string;
      birthTime: string;
      cityName: string;
      hasBirthTime: boolean;
    }) => {
      setDelivery("sending");
      try {
        const response = await fetch("/api/natal/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await response.json()) as {
          success?: boolean;
          data?: { delivered?: boolean; reason?: string | null };
        };
        if (!response.ok || !data.success) {
          setDelivery("failed");
          return;
        }
        setDelivery(
          data.data?.delivered
            ? "sent"
            : data.data?.reason === "email_not_configured"
              ? "unconfigured"
              : "failed",
        );
      } catch {
        setDelivery("failed");
      }
    },
    [],
  );

  // Hesaplamanin kendisi, hangi yoldan cagrildigindan bagimsiz.
  //
  // Iki giris var: formun kendisi ve kopruden gelen adres (yukselen burc
  // hesaplayicisi ayni uc alani zaten topluyor). Ikisinin ayri ayri harita
  // kurmasi, birinde duzeltilen bir kenar durumun digerinde durmasi demekti.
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
      if (!year || !month || !day || year < 1900 || year > new Date().getFullYear()) {
        setError("Geçerli bir doğum tarihi gir (1900 ve sonrası).");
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
      // Sonuc ekrana geldigi an: hesaplama basarili olup da kullanicinin sonucu
      // hic gormedigi durum (hata, yonlendirme) ayirt edilebilsin diye ayri.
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

  // Kopruden gelen ziyaretci.
  //
  // Yukselen burc hesaplayicisinda tarih, saat ve sehri zaten yazmis biri
  // buraya geldiginde ayni uc alani bastan doldurmuyor: alanlar dolu geliyor ve
  // ucu de gecerliyse harita kendiliginde ciziliyor. Ucretsiz sonucu gormek
  // icin atilacak adim sayisi bu yolda sifir.
  //
  // Adres, React'in disindaki bir kaynak: sayfa statik uretiliyor ve sorgu
  // dizesi sunucuda bilinmiyor. Bu yuzden okuma baglama sonrasina kaliyor ve
  // tek seferlik: sonradan alan degistiren ziyaretcinin yazdigini, adres
  // cubugunda duran eski deger ezmemeli.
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
      <form className="card form-grid" onSubmit={handleSubmit}>
        <div className="natal-form__row">
          <div className="field">
            <label htmlFor="birthDate">Doğum tarihi</label>
            <input
              id="birthDate"
              type="date"
              autoComplete="bday"
              min="1900-01-01"
              max={new Date().toISOString().slice(0, 10)}
              value={birthDate}
              onChange={(event) => {
              markStarted();
              setBirthDate(event.target.value);
            }}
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
          </div>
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

        {/* Ilk karsilasmada tek cumle. Dortte birlik derece sapmasi, ev
            sistemi, MC -- hepsi dogru ve hepsi sayfanin SSS'inde duruyor;
            formun icinde okundugunda ise "yanlis yaparsam bozulur mu" diye
            dusunduren, gereksiz bir stres uretiyorlardi. */}
        <p className="field-hint">
          {timeUnknown
            ? "Sorun değil — gezegenlerin burçları yine hesaplanır. Yükselen ve evler için saat gerekiyor."
            : "Nüfus cüzdanındaki saati yazman yeterli."}
        </p>

        <div className="field">
          <label htmlFor="city">Doğum şehri</label>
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

        {/* Uc itiraz, dugmenin altinda ve tek satirda.
            Formun ustunde dururken telefonda dugmeyi ilk ekranin disina
            itiyorlardi; oysa isleri ikna etmek degil, "once uye mi olmam
            gerekiyor / ucretli mi" sorularini dugmeye basmadan kapatmak. */}
        <ul className="form-trust">
          <li>Ücretsiz ve eksiksiz</li>
          <li>Üyelik yok</li>
          <li>Sonuç birkaç saniyede</li>
        </ul>
      </form>

      <div ref={resultRef} />

      {chart ? (
        <>
          <section className="card page-stack" id="sonuc" aria-live="polite">
            <h2 className="section-title">Doğum haritan</h2>

            {/* Sonucun başındaki hızlı satın alma.
                Bir bağlantıydı ve karar vermiş alıcıya dört adım ödetiyordu:
                bas, beş ekran in, kartı oku, kutuyu işaretle, satın al. Şimdi
                ödeme buradan başlıyor. Aşağıdaki tam kart yerinde: orası henüz
                karar vermemiş olana ait. */}
            {paidReport.enabled ? (
              <OfferQuickBuy
                config={paidReport}
                targetId="detayli-rapor"
                accepted={sozlesmeOnayi}
                onAccepted={setSozlesmeOnayi}
                durum={siparis}
                payload={siparisGovdesi()}
              />
            ) : null}

            {delivery === "sent" ? (
              <p className="message--success" role="status">
                Haritanın bir kopyasını <strong>{email.trim()}</strong> adresine gönderdik.
                Gelen kutunda yoksa spam klasörüne de bak.
              </p>
            ) : null}
            {delivery === "sending" ? (
              <p className="message" role="status">
                Haritan e-postana gönderiliyor…
              </p>
            ) : null}
            {delivery === "failed" || delivery === "unconfigured" ? (
              <p className="message" role="status">
                Haritan aşağıda hazır. E-posta gönderimi şu anda yapılamadı — sayfayı
                kapatmadan kaydetmek istersen ekran görüntüsü alabilirsin.
              </p>
            ) : null}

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
              <p className="tiny-copy">
                Ev sistemi: Tam Burç (Whole Sign). Yükselen burcunun tamamı 1. ev, sonraki burç
                2. ev olacak şekilde ilerler.
              </p>
            </section>
          ) : null}

          {/* Köprü: ücretsiz kısmın bittiğini ve satılan şeyin ne olduğunu
              söyleyen tek cümle.
              Teklif kartı buraya, okumanın ardına taşındı. Önce haritanın
              hemen altındaydı ve ziyaretçi ücretsiz tek bir cümle okumadan
              fiyatla karşılaşıyordu; kartın kendi iddiası da ("bunların ne
              anlama geldiğini anlatıyorum") hiçbir yorumu okumamış birine
              söylenmiş oluyordu. Fiyat yine de görünür: sayfanın üstündeki
              ince şerit duruyor ve satmıyor, ürünün var olduğunu söylüyor. */}
          {paidReport.enabled ? (
            <div className="natal-bridge">
              <h2 className="natal-bridge__title">
                Haritanı gördün. Peki bunlar sende ne anlama geliyor?
              </h2>
              <p className="page-copy">
                Buraya kadarki her şey ücretsiz ve eksiksiz: haritan, tablon, üç yerleşimin
                ve evlerin. Eksik olan tek şey bunların birbirine nasıl bağlandığı — hangi
                gezegen hangi evde ne yapıyor, en sıkı açıların günlük hayatta nereye denk
                düşüyor.
              </p>
            </div>
          ) : null}

          <NatalReportOffer
            config={paidReport}
            chart={chart}
            accepted={sozlesmeOnayi}
            onAccepted={setSozlesmeOnayi}
            durum={siparis}
            payload={{
              email: email.trim().toLowerCase(),
              birthDate,
              birthTime: timeUnknown ? "" : birthTime,
              cityName,
              hasBirthTime: !timeUnknown,
            }}
          />

          {/* Teklif kartı sayfanın en altında ve telefonda oraya inmek beş
              ekran sürüyor. Şerit yalnızca kart ekranın altındayken duruyor. */}
          {paidReport.enabled ? (
            <StickyOfferCta
              targetId="detayli-rapor"
              label={URUN.natal.kisa}
              price={paidReport.price}
              currency={paidReport.currency}
              calculator="natal"
              /* Telefonda en çok dokunulan öğe bu. Alıcının adı ve adresi
                 gerekmiyorsa (ürün bağlantısı yolu) şerit doğrudan ödemeyi
                 başlatıyor; gerekiyorsa alanların bulunduğu karta iniyor. */
              satinAl={
                hizliSatisMumkun
                  ? () => void siparis.satinAl("sticky", siparisGovdesi())
                  : undefined
              }
              busy={siparis.busy}
              accepted={sozlesmeOnayi}
              onAccepted={setSozlesmeOnayi}
              uyariSayaci={siparis.uyariSayaci}
              onUyari={() =>
                siparis.uyar("Devam etmek için mesafeli satış sözleşmesini onaylaman gerekiyor.")
              }
            />
          ) : null}

          {/* Adres formda istendi ama orada henüz hiçbir şey olmamıştı: ziyaretçi
              haritasını görmemişti. Aynı soru sonucun altında somut bir şeyin
              karşılığı oluyor — ekrandaki bu harita, bu adrese. Adresini zaten
              yazmış olana tekrar sorulmuyor. */}
          {delivery === "idle" ? (
            <SaveChartCard
              source="natal"
              zodiacSign={chart.planets[0].sign}
              onSend={async (address) => {
                setEmail(address);
                await deliverByEmail({
                  email: address,
                  birthDate,
                  birthTime: timeUnknown ? "" : birthTime,
                  cityName: findCity(cityName).name,
                  hasBirthTime: !timeUnknown,
                });
              }}
            />
          ) : null}

          {/* Sonucun altindaki tek yonlendirme.
              Uc chip vardi ve ucu de ayni agirliktaydi: gunluk yorum, uyum
              tablosu, yukselen hesaplayici. Haritasini yeni gormus birinin
              merak ettigi sey neredeyse her zaman ayni ve o listede yoktu --
              "peki bu kisiyle uyumlu muyum". Ikinci urunun girisi de orasi. */}
          <section className="card next-step">
            <span className="eyebrow">Sonraki adım</span>
            <h2 className="section-title">Peki bir başkasıyla uyumun?</h2>
            <p className="page-copy">
              Aynı hesap iki kişi için de çalışıyor: ikinizin haritası arasındaki gezegen
              açılarını ve uyum puanını ücretsiz gör.
            </p>
            <div className="inline-actions">
              <Link className="button" href="/iliski-raporu">
                Uyumumuzu ücretsiz hesapla
              </Link>
            </div>
            <p className="tiny-copy">
              <Link href={`/horoscope/daily/${chart.planets[0].sign}`}>
                {signNameTr[chart.planets[0].sign]} burcunun günlük yorumu
              </Link>
            </p>
          </section>
        </>
      ) : null}
    </div>
  );
}
