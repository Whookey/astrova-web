import Link from "next/link";
import { natalReportCurrency, natalReportEnabled, natalReportPrice } from "@/lib/config/env";

// The bridge from a general page to the one page that sells.
//
// Almost nobody arrives at /dogum-haritasi directly. They land on a daily
// horoscope or a sign profile from search, read the thing they came for, and
// leave — and the offer, which only exists further down the funnel, never gets
// shown to them. This is what turns those pages into an entrance.
//
// The argument it makes is the honest one and also the strongest: the page they
// are reading is about twelve million people, and the free tool is about them.
// The paid report is mentioned but not pushed, because the click being asked
// for here is to a free calculator, and asking for a purchase at this distance
// converts worse than asking for the step before it.

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

type Props = {
  /** Sign name in Turkish, when the surrounding page is about one sign. */
  signName?: string;
};

export function ReportCta({ signName }: Readonly<Props>) {
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? natalReportCurrency;

  const heading = signName
    ? `${signName} burcu senin sadece Güneş'in`
    : "Burç yorumu herkes için aynı, harita değil";

  return (
    <section className="card report-cta">
      <span className="eyebrow">Kişiye özel</span>
      <h2 className="section-title">{heading}</h2>

      <p className="page-copy">
        {signName
          ? `Bu sayfadaki yorum, ${signName} burcunda doğan herkes için geçerli. Oysa Ay'ın, Merkür'ün ve yükselenin bambaşka burçlarda olabilir — karakterini asıl onlar ayırıyor.`
          : "Günlük yorumlar tek bir gezegene, Güneş'e bakar. Doğum haritan on gezegenin tamamını, hangi burçta ve hangi yaşam alanında olduklarıyla birlikte gösterir."}{" "}
        Doğum tarihini, saatini ve şehrini gir; haritanın tamamını ücretsiz hesapla.
      </p>

      <div className="inline-actions">
        <Link className="button" href="/dogum-haritasi">
          Doğum haritamı ücretsiz hesapla
        </Link>
      </div>

      <p className="tiny-copy">
        Hesaplama tamamen ücretsiz ve eksiksizdir.
        {natalReportEnabled
          ? ` İstersen haritanın on gezegeni tek tek yorumlayan detaylı raporunu ${symbol}${natalReportPrice} karşılığında PDF olarak alabilirsin.`
          : ""}
      </p>
    </section>
  );
}
