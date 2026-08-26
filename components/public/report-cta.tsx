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
//
// Bağlam taşıyan köprü, genel çağrıdan belirgin şekilde iyi dönüşür: yükselen
// sayfasında yükselenden, uyum sayfasında iki haritadan söz eden bir cümle,
// her sayfada aynı duran "raporunu al" düğmesinden farklı bir şey vaat eder.
// `context` o cümleyi seçer; verilmezse eski genel metin çalışır.

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

export type CtaContext = "rising" | "compatibility" | "sun" | "horoscope";

type Props = {
  /** Sign name in Turkish, when the surrounding page is about one sign. */
  signName?: string;
  /** Hangi sayfadan geldiği: köprünün cümlesini bu belirler. */
  context?: CtaContext;
};

function metin(context: CtaContext | undefined, signName: string | undefined) {
  switch (context) {
    case "rising":
      return {
        heading: "Yükselenin kapı, harita evin kendisi",
        body:
          "Yükselen burcun haritanın nereden başladığını söyler: hangi gezegenin hangi " +
          "yaşam alanına düştüğünü o belirler. Ama tek başına bir başlangıç noktasıdır — " +
          "asıl anlatı, o çerçevenin içine yerleşen on gezegende.",
        action: "Yükselenimi haritamın tamamıyla oku",
      };
    case "compatibility":
      return {
        heading: "Uyum iki haritanın konuşması, iki burcun değil",
        body:
          "Bu sayfadaki karşılaştırma güneş burçlarına bakar. Oysa ilişkide asıl farkı " +
          "yaratan yerler Ay, Venüs ve Mars — ve onlar ikinizde de bambaşka burçlarda " +
          "olabilir. Önce kendi haritanı gör; ikinizin haritasını ayrı ayrı okumak, " +
          "burç eşleşmesinden çok daha fazlasını söyler.",
        action: "Kendi haritamı ücretsiz hesapla",
      };
    case "sun":
      return {
        heading: "Güneş burcun haritanın yalnızca bir satırı",
        body:
          "Doğum tarihin güneş burcunu verir; bu, haritandaki on konumdan biri. Ay'ın " +
          "duygunu, Merkür'ün anlatma biçimini, yükselenin ilk izlenimini ayrı ayrı " +
          "yönetir — ve hepsi başka burçlarda olabilir.",
        action: "Haritamın tamamını ücretsiz hesapla",
      };
    default:
      return {
        heading: signName
          ? `${signName} burcu senin sadece Güneş'in`
          : "Burç yorumu herkes için aynı, harita değil",
        body: signName
          ? `Bu sayfadaki yorum, ${signName} burcunda doğan herkes için geçerli. Oysa Ay'ın, Merkür'ün ve yükselenin bambaşka burçlarda olabilir — karakterini asıl onlar ayırıyor.`
          : "Günlük yorumlar tek bir gezegene, Güneş'e bakar. Doğum haritan on gezegenin tamamını, hangi burçta ve hangi yaşam alanında olduklarıyla birlikte gösterir.",
        action: "Doğum haritamı ücretsiz hesapla",
      };
  }
}

export function ReportCta({ signName, context }: Readonly<Props>) {
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? natalReportCurrency;
  const { heading, body, action } = metin(context, signName);

  return (
    <section className="card report-cta">
      <span className="eyebrow">Kişiye özel</span>
      <h2 className="section-title">{heading}</h2>

      <p className="page-copy">
        {body} Doğum tarihini, saatini ve şehrini gir; haritanın tamamını ücretsiz hesapla.
      </p>

      <div className="inline-actions">
        <Link className="button" href="/dogum-haritasi">
          {action}
        </Link>
        {natalReportEnabled ? (
          <Link className="button--ghost" href="/ornek-rapor">
            Örnek raporu gör
          </Link>
        ) : null}
      </div>

      <p className="tiny-copy">
        Hesaplama tamamen ücretsiz ve eksiksizdir.
        {natalReportEnabled
          ? ` İstersen haritanın on gezegeni tek tek yorumlayan detaylı raporunu ${symbol}${natalReportPrice} karşılığında PDF olarak alabilirsin — nasıl bir metin olduğunu ödemeden önce örnek raporda görebilirsin.`
          : ""}
      </p>
    </section>
  );
}
