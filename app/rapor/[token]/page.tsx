import type { Metadata } from "next";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { supportEmail } from "@/lib/config/env";
import { planetNameTr, planetSymbol } from "@/lib/astrology/natal";
import { genitive, possessed } from "@/lib/format/turkish";
import { factsForOrder, synastryFactsForOrder } from "@/lib/report/fulfil";
import type { GeneratedReport } from "@/lib/report/generate";
import type { SynastryReport } from "@/lib/report/synastry-generate";
import { PrintButton } from "@/components/public/print-button";

// The customer's own copy of a paid report.
//
// Outside every route group on purpose: no site header, no nav, no footer — this
// page exists to be read and printed. The token in the URL is the only key; it
// is 48 hex characters and unrelated to the order id, which travels through
// admin URLs and logs.
//
// Headings are rebuilt from the ephemeris on every render rather than read out
// of the stored text, so the placement printed beside a paragraph is always the
// computed one.

export const metadata: Metadata = {
  title: "Doğum Haritası Raporun — Astrova",
  robots: { index: false, follow: false, nocache: true },
};

type Props = { params: Promise<{ token: string }> };

type OrderRow = {
  reference_code: string;
  birth_date: string;
  birth_time: string | null;
  birth_city: string;
  has_birth_time: boolean;
  report_json: GeneratedReport | SynastryReport | null;
  delivered_at: string | null;
  product?: string | null;
  buyer_name?: string | null;
  partner_name?: string | null;
  partner_birth_date?: string | null;
  partner_birth_time?: string | null;
  partner_birth_city?: string | null;
  partner_has_birth_time?: boolean | null;
};

/** Raporun yerine gecen aciklama.
 *
 * notFound() burada yanlis cevap: bu sayfaya gelen kisi parasini odemis ve
 * elindeki baglantiyi kullaniyor. "Sayfa bulunamadi" ona ne yapacagini
 * soylemez; bir de kimi durumda rapor gercekten yok degil, henuz uretilmemis
 * oluyor. Iki durumu ayirip ikisinde de ne yapilacagini yaziyoruz.
 */
const destekAdresi = supportEmail;

function BaglantiSorunu({ baslik, aciklama }: { baslik: string; aciklama: string }) {
  return (
    <main className="report-page">
      <header className="report-head">
        <div>
          <p className="report-eyebrow">Astrova · Doğum Haritası Raporu</p>
          <h1 className="report-title">{baslik}</h1>
        </div>
      </header>
      <p className="report-lead">{aciklama}</p>
      <p>
        Siparişiniz duruyor, kaybolmadı. Sipariş numaranız ve doğum tarihinizle{" "}
        <a href="/raporumu-bul">raporumu bul</a> sayfasından kendiniz ulaşabilirsiniz.
      </p>
      <p>
        Orada da bulamazsanız sipariş numaranızla birlikte{" "}
        <a href={`mailto:${destekAdresi}`}>{destekAdresi}</a> adresine yazın;
        raporunuzun bağlantısını yeniden gönderelim.
      </p>
    </main>
  );
}

export default async function ReportPage({ params }: Props) {
  const { token } = await params;

  const gecersiz = (
    <BaglantiSorunu
      baslik="Bu bağlantı çalışmıyor"
      aciklama={
        "Bağlantı eksik kopyalanmış ya da e-posta programı tarafından bölünmüş olabilir. " +
        "Adresin tamamının yapıştırıldığından emin olun."
      }
    />
  );

  if (!/^[a-f0-9]{32,64}$/.test(token)) return gecersiz;

  const db = createAdminSupabaseClient();
  if (!db) return gecersiz;

  const { data, error } = await db
    .from("natal_orders")
    .select(
      "reference_code,birth_date,birth_time,birth_city,has_birth_time,report_json,delivered_at,product,buyer_name,partner_name,partner_birth_date,partner_birth_time,partner_birth_city,partner_has_birth_time",
    )
    .eq("access_token", token)
    .maybeSingle();

  if (error || !data) return gecersiz;

  const order = data as OrderRow;
  const report = order.report_json;
  if (!report) {
    // Baglanti dogru, siparis de duruyor: rapor henuz uretilmemis. Uretim
    // suprusu her 10 dakikada bir doner, yani bu genellikle bekleme durumudur.
    return (
      <BaglantiSorunu
        baslik="Raporunuz hazırlanıyor"
        aciklama={
          "Doğum haritanız hesaplandı, yorumu yazılıyor. Bu sayfayı birkaç dakika " +
          "sonra yenilediğinizde raporunuz burada olacak."
        }
      />
    );
  }

  // İlişki analizi de bu bağlantıdan okunuyor: Instagram mesajı PDF eki
  // taşımıyor ve /admin'den hazırlanan ilişki analizinin müşteriye giden tek
  // kopyası bu sayfa.
  if (order.product === "synastry" && order.partner_birth_date) {
    return <IliskiRaporu order={order} report={report as SynastryReport} />;
  }

  const natal = report as GeneratedReport;
  const facts = factsForOrder(order);

  return (
    <main className="report-page">
      <header className="report-head">
        <div>
          <p className="report-eyebrow">Astrova · Doğum Haritası Raporu</p>
          <h1 className="report-title">
            {facts.birthLabel} · {facts.cityName}
          </h1>
        </div>
        <PrintButton />
      </header>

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

      <p className="report-lead">{natal.opening}</p>

      <h2 className="report-h2">Gezegenlerin</h2>
      {natal.planets.map((section) => {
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

      {natal.angles && facts.ascendant && facts.midheaven ? (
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
            <p>{natal.angles}</p>
          </article>
        </>
      ) : null}

      {natal.aspects.length > 0 ? (
        <>
          <h2 className="report-h2">Açıların</h2>
          {natal.aspects.map((aspect) => {
            const fact = facts.aspects.find(
              (a) =>
                (a.a === aspect.a && a.b === aspect.b) || (a.a === aspect.b && a.b === aspect.a),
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
      <p>{natal.balance}</p>

      <h2 className="report-h2">Öne çıkanlar</h2>
      <ul className="report-list">
        {natal.closing.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <footer className="report-foot">
        <p>
          Sipariş numaran: <strong>{order.reference_code}</strong>
          {order.delivered_at
            ? ` · ${new Date(order.delivered_at).toLocaleDateString("tr-TR")}`
            : ""}
        </p>
        <p>
          Gezegen konumları standart astronomik serilerle hesaplanmıştır; ev sistemi Tam Burç
          (Whole Sign). Bu rapor bilgilendirme ve kişisel içgörü amaçlıdır; tıbbi, hukuki,
          finansal veya psikolojik tavsiye yerine geçmez.
        </p>
        <p>astro-va.com</p>
      </footer>
    </main>
  );
}

function IliskiRaporu({ order, report }: { order: OrderRow; report: SynastryReport }) {
  const facts = synastryFactsForOrder({
    id: "",
    email: "",
    status: "",
    report_generated_at: null,
    report_attempts: 0,
    access_token: null,
    ...order,
  });
  const a = facts.a.name;
  const b = facts.b.name;

  const bolumler: Array<[string, string]> = [
    ["Duygusal ihtiyaçlar", report.emotional],
    ["Çekim", report.attraction],
    ["İletişim", report.communication],
    ["Sürtünme", report.friction],
    ["Uzun vade", report.longTerm],
  ];

  return (
    <main className="report-page">
      <header className="report-head">
        <div>
          <p className="report-eyebrow">Astrova · İlişki Analizi</p>
          <h1 className="report-title">
            {a} &amp; {b}
          </h1>
        </div>
        <PrintButton />
      </header>

      <section className="report-triad">
        <div className="report-triad__item">
          <span className="report-label">Uyum puanı</span>
          <strong>{facts.score}</strong>
        </div>
        <div className="report-triad__item">
          <span className="report-label">Destekleyen</span>
          <strong>{facts.harmony}</strong>
        </div>
        <div className="report-triad__item">
          <span className="report-label">Zorlayan</span>
          <strong>{facts.tension}</strong>
        </div>
      </section>

      <p className="report-lead">{report.opening}</p>

      {report.dynamics.length > 0 ? (
        <>
          <h2 className="report-h2">Aranızdaki temaslar</h2>
          {report.dynamics.map((item) => {
            const fact = facts.aspects.find((x) => x.a === item.a && x.b === item.b);
            return (
              <article key={`${item.a}-${item.b}`} className="report-block">
                <h3 className="report-h3">
                  {genitive(a)} {possessed(planetNameTr[item.a])} – {genitive(b)}{" "}
                  {possessed(planetNameTr[item.b])}
                  <span className="report-placement">
                    {fact ? fact.kindTr.toLocaleLowerCase("tr") : ""}
                  </span>
                </h3>
                <p>{item.text}</p>
              </article>
            );
          })}
        </>
      ) : null}

      {bolumler.map(([baslik, metin]) => (
        <section key={baslik}>
          <h2 className="report-h2">{baslik}</h2>
          <p>{metin}</p>
        </section>
      ))}

      <h2 className="report-h2">Ne yapılabilir</h2>
      <ul className="report-list">
        {report.advice.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <footer className="report-foot">
        <p>
          Sipariş numaranız: <strong>{order.reference_code}</strong>
        </p>
        <p>
          Puan, iki harita arasındaki açıların ağırlıklı toplamıdır — bir ölçüm, bir kader değil.
          Bu rapor bilgilendirme ve kişisel içgörü amaçlıdır; profesyonel tavsiye yerine geçmez.
        </p>
        <p>astro-va.com</p>
      </footer>
    </main>
  );
}
