import Link from "next/link";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { planetNameTr, planetSymbol } from "@/lib/astrology/natal";
import { SAMPLE_BIRTH, SAMPLE_REPORT } from "@/lib/content/sample-report";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
} from "@/lib/config/env";
import { factsForOrder } from "@/lib/report/fulfil";
import { GUVEN_MADDELERI, URUN } from "@/lib/content/urun";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Sitenin asıl satış sayfası.
//
// Satılan şey yazının kendisi, ve müşteri onu görmeden ödüyordu. Bu sayfa o
// boşluğu kapatıyor: gerçek üretim hattının yazdığı bir raporun tamamı,
// kısaltılmadan, kilitsiz. Kesip "gerisi ücretli" demek burada işe yaramaz —
// ikna eden şey metnin bu haritaya ne kadar özel olduğu, ve bu ancak tamamı
// okununca görülüyor.
//
// Sayfanın kendisi "örnek rapor" diye tanıtılıyordu ve bu onu bir vitrin
// dipnotu gibi gösteriyordu. Oysa buraya gelen kişi ürünü değerlendiriyor:
// üstte ödemeden önce okuyabildiğini, altta ise ne için ödediğini söyleyen bir
// kapanış olmalı. Metnin kendisi teknik ve öyle kalmalı — o teknik yoğunluk
// ürünün kanıtı — ama satış argümanı ziyaretçinin kendi diliyle konuşuyor.
//
// Arama motorlarına açık: "doğum haritası raporu örneği" arayan kişi zaten
// almayı düşünen kişidir.

export const metadata = withPublicMetadata({
  pathname: "/ornek-rapor",
  title: "Örnek Doğum Haritası Raporu — Ödemeden Önce Tamamını Oku",
  description:
    "Kişiye özel doğum haritası analizi nasıl bir metin? Gerçek üretim hattından geçmiş " +
    "bir raporun tamamı — on gezegen, açılar ve element dengesiyle, kısaltılmadan.",
  ogType: "article",
});

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

export default function Page() {
  const facts = factsForOrder(SAMPLE_BIRTH);
  const report = SAMPLE_REPORT;
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? natalReportCurrency;

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Örnek rapor", href: "/ornek-rapor" },
        ]}
      />

      <article className="card page-stack">
        <span className="eyebrow">Örnek rapor</span>
        <h1 className="page-title">Aldığın analiz tam olarak böyle görünüyor</h1>
        {natalReportEnabled ? (
          <p className="page-copy ornek-rapor__vaat">
            {symbol}
            {natalReportPrice} ödemeden önce alacağın metnin tamamını buradan okuyabilirsin.
          </p>
        ) : null}
        <p className="page-copy">
          Aşağıdaki metin kısaltılmadı, kilitlenmedi, tanıtım için yeniden yazılmadı. Kurgusal
          bir doğum verisi için — <strong>{facts.birthLabel}</strong>, {facts.cityName} — asıl
          üretim hattından geçmiş bir raporun tamamı. Kendi analizin de bu yapıda olur; içindeki
          her cümle senin haritandaki konumlardan yazılır.
        </p>

        <div className="inline-actions">
          <Link className="button" href="/dogum-haritasi">
            Kendi Haritamı Hesapla
          </Link>
        </div>
      </article>

      {/* Metnin kendisi teknik: "12. evde yoğunlaşan Balık enerjisi", "Plüton
          ile zorlayıcı bağlar". Doğru ve ürünün kanıtı, ama satın alma kararını
          veren cümleler değil. Bu blok, aşağıdaki teknik metnin hangi insani
          soruların cevabı olduğunu önden söylüyor — okuyucu aşağıyı o gözle
          okuyor. */}
      <section className="card page-stack">
        <span className="eyebrow">Aşağıdaki metin neyi anlatıyor</span>
        <h2 className="section-title">Analiz bu soruların cevabını yazıyor</h2>
        <ul className="offer-questions">
          <li>İlişkilerde neden hep aynı yere geliyorum?</li>
          <li>Neden bazı şeyleri kafama bu kadar takıyorum?</li>
          <li>Kariyerimde nereye doğru gidiyorum, neden bazı işler bana ağır geliyor?</li>
          <li>Yakınlarımın gördüğü ben ile içeriden hissettiğim ben neden farklı?</li>
        </ul>
        <p className="tiny-copy">
          Cevaplar astroloji diliyle yazılıyor — hangi gezegen, hangi ev, hangi açı. Aşağıda
          gördüğün yoğunluk şablon olmadığının kanıtı: her cümle bir konumdan çıkıyor.
        </p>
      </section>

      <article className="card page-stack">
        <section className="report-triad">
          <div className="report-triad__item">
            <span className="report-label">Güneş</span>
            <strong>
              {facts.planets[0].signTr} {facts.planets[0].degree}
            </strong>
          </div>
          <div className="report-triad__item">
            <span className="report-label">Ay</span>
            <strong>
              {facts.planets[1].signTr} {facts.planets[1].degree}
            </strong>
          </div>
          {facts.ascendant ? (
            <div className="report-triad__item">
              <span className="report-label">Yükselen</span>
              <strong>
                {facts.ascendant.signTr} {facts.ascendant.degree}
              </strong>
            </div>
          ) : null}
        </section>

        <p className="report-lead">{report.opening}</p>

        <h2 className="report-h2">Gezegenlerin</h2>
        {report.planets.map((section) => {
          const fact = facts.planets.find((p) => p.planet === section.planet);
          if (!fact) return null;
          return (
            <article key={section.planet} className="report-block">
              <h3 className="report-h3">
                <span aria-hidden="true">{planetSymbol[fact.planet]}</span> {fact.nameTr}
                <span className="report-placement">
                  {fact.signTr} {fact.degree}
                  {facts.hasBirthTime ? ` · ${fact.house}. ev` : ""}
                  {fact.retrograde ? " · retrograd" : ""}
                </span>
              </h3>
              <p>{section.text}</p>
            </article>
          );
        })}

        {report.angles && facts.ascendant && facts.midheaven ? (
          <>
            <h2 className="report-h2">Yükselen ve tepe noktası</h2>
            <article className="report-block">
              <h3 className="report-h3">
                Yükselen {facts.ascendant.signTr}
                <span className="report-placement">
                  MC {facts.midheaven.signTr} {facts.midheaven.degree}
                  {facts.chartRuler
                    ? ` · yönetici ${facts.chartRuler.nameTr}, ${facts.chartRuler.house}. ev`
                    : ""}
                </span>
              </h3>
              <p>{report.angles}</p>
            </article>
          </>
        ) : null}

        {report.aspects.length > 0 ? (
          <>
            <h2 className="report-h2">Açıların</h2>
            {report.aspects.map((aspect) => {
              const fact = facts.aspects.find(
                (a) =>
                  (a.a === aspect.a && a.b === aspect.b) ||
                  (a.a === aspect.b && a.b === aspect.a),
              );
              return (
                <article key={`${aspect.a}-${aspect.b}`} className="report-block">
                  <h3 className="report-h3">
                    {planetNameTr[aspect.a]} – {planetNameTr[aspect.b]}
                    <span className="report-placement">
                      {fact ? `${fact.kindTr.toLowerCase()} · ${fact.strength}` : ""}
                    </span>
                  </h3>
                  <p>{aspect.text}</p>
                </article>
              );
            })}
          </>
        ) : null}

        <h2 className="report-h2">Element ve nitelik dengen</h2>
        <div className="report-balance">
          {facts.elements.map((element) => (
            <span key={element.key} className="report-chip">
              {element.nameTr} {element.count}
            </span>
          ))}
          {facts.modalities.map((modality) => (
            <span key={modality.key} className="report-chip report-chip--alt">
              {modality.nameTr} {modality.count}
            </span>
          ))}
        </div>
        <p>{report.balance}</p>

        <h2 className="report-h2">Öne çıkanlar</h2>
        <ul className="report-list">
          {report.closing.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>

      <section className="card report-cta">
        <span className="eyebrow">Sıra sende</span>
        <h2 className="section-title">Bu analiz senin haritan için yazılsın</h2>
        <p className="page-copy">
          Önce doğum tarihini, saatini ve şehrini gir; haritan ücretsiz ve eksiksiz ekrana
          gelsin. Yukarıdaki gibi gezegen gezegen yazılmış{" "}
          {URUN.natal.ad.toLocaleLowerCase("tr")} istersen{" "}
          {natalReportEnabled ? `${symbol}${natalReportPrice} karşılığında ` : ""}
          PDF olarak e-postana gönderiyoruz.
        </p>
        {natalReportEnabled ? (
          <ul className="offer-trust">
            {GUVEN_MADDELERI.map((madde) => (
              <li key={madde}>{madde}</li>
            ))}
          </ul>
        ) : null}
        <div className="inline-actions">
          <Link className="button" href="/dogum-haritasi">
            Haritamı Ücretsiz Hesapla
          </Link>
        </div>
        <p className="tiny-copy">
          Zaten satın aldıysan: <Link href="/raporumu-bul">raporunu buradan bulabilirsin</Link>.
        </p>
        <p className="tiny-copy">
          Rapor gezegen konumlarını standart astronomik serilerle hesaplar; ev sistemi Tam Burç
          (Whole Sign). Bilgilendirme ve kişisel içgörü amaçlıdır; tıbbi, hukuki, finansal veya
          psikolojik tavsiye yerine geçmez.
        </p>
      </section>
    </div>
  );
}
