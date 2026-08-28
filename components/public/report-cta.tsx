import Link from "next/link";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  synastryReportEnabled,
  synastryReportPrice,
} from "@/lib/config/env";

// The bridge from a general page to the pages that sell.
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
//
// Uyum bağlamı artık doğum haritasına değil ilişki raporuna gidiyor. 157 uyum
// sayfası vardı ve hepsi ziyaretçiyi "önce kendi haritanı hesapla" diye tek
// kişilik bir araca yolluyordu — oysa o kişi iki kişiyi merak ederek gelmişti.
// Aradığı şeyin kendisi artık var; köprünün onu göstermemesi için sebep yok.

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

export type CtaContext = "rising" | "compatibility" | "sun" | "horoscope";

type Props = {
  /** Sign name in Turkish, when the surrounding page is about one sign. */
  signName?: string;
  /** Hangi sayfadan geldiği: köprünün cümlesini bu belirler. */
  context?: CtaContext;
};

type Bridge = {
  heading: string;
  body: string;
  /** Ücretsiz aracın kendisini tarif eden kapanış cümlesi. */
  freeLine: string;
  action: string;
  href: string;
  /** Bu köprünün ucundaki ücretli ürün — fiyat satırını bu seçer. */
  product: "natal" | "synastry";
};

function metin(context: CtaContext | undefined, signName: string | undefined): Bridge {
  switch (context) {
    case "rising":
      return {
        heading: "Yükselenin kapı, harita evin kendisi",
        body:
          "Yükselen burcun haritanın nereden başladığını söyler: hangi gezegenin hangi " +
          "yaşam alanına düştüğünü o belirler. Ama tek başına bir başlangıç noktasıdır — " +
          "asıl anlatı, o çerçevenin içine yerleşen on gezegende.",
        freeLine:
          "Doğum tarihini, saatini ve şehrini gir; haritanın tamamını ücretsiz hesapla.",
        action: "Yükselenimi haritamın tamamıyla oku",
        href: "/dogum-haritasi",
        product: "natal",
      };
    case "compatibility":
      return {
        heading: "Uyum iki haritanın konuşması, iki burcun değil",
        body:
          "Bu sayfadaki karşılaştırma güneş burçlarına bakar: 144 ihtimalden biri. Oysa " +
          "ilişkide asıl farkı yaratan yerler Ay, Venüs ve Mars — ve onlar ikinizde de " +
          "bambaşka burçlarda olabilir. İki doğum haritasını karşılaştırdığında aynı burç " +
          "çiftinden iki ilişki bambaşka çıkar.",
        freeLine:
          "İkinizin doğum tarihini, saatini ve şehrini gir; aranızdaki gezegen açılarını ve " +
          "hesaplanan uyum puanını ücretsiz gör.",
        action: "İkimizin uyumunu ücretsiz hesapla",
        href: "/iliski-raporu",
        product: "synastry",
      };
    case "sun":
      return {
        heading: "Güneş burcun haritanın yalnızca bir satırı",
        body:
          "Doğum tarihin güneş burcunu verir; bu, haritandaki on konumdan biri. Ay'ın " +
          "duygunu, Merkür'ün anlatma biçimini, yükselenin ilk izlenimini ayrı ayrı " +
          "yönetir — ve hepsi başka burçlarda olabilir.",
        freeLine:
          "Doğum tarihini, saatini ve şehrini gir; haritanın tamamını ücretsiz hesapla.",
        action: "Haritamın tamamını ücretsiz hesapla",
        href: "/dogum-haritasi",
        product: "natal",
      };
    default:
      return {
        heading: signName
          ? `${signName} burcu senin sadece Güneş'in`
          : "Burç yorumu herkes için aynı, harita değil",
        body: signName
          ? `Bu sayfadaki yorum, ${signName} burcunda doğan herkes için geçerli. Oysa Ay'ın, Merkür'ün ve yükselenin bambaşka burçlarda olabilir — karakterini asıl onlar ayırıyor.`
          : "Günlük yorumlar tek bir gezegene, Güneş'e bakar. Doğum haritan on gezegenin tamamını, hangi burçta ve hangi yaşam alanında olduklarıyla birlikte gösterir.",
        freeLine:
          "Doğum tarihini, saatini ve şehrini gir; haritanın tamamını ücretsiz hesapla.",
        action: "Doğum haritamı ücretsiz hesapla",
        href: "/dogum-haritasi",
        product: "natal",
      };
  }
}

export function ReportCta({ signName, context }: Readonly<Props>) {
  const symbol = CURRENCY_SYMBOL[natalReportCurrency] ?? natalReportCurrency;
  const bridge = metin(context, signName);

  const isSynastry = bridge.product === "synastry";
  const paidEnabled = isSynastry ? synastryReportEnabled : natalReportEnabled;
  const price = isSynastry ? synastryReportPrice : natalReportPrice;

  return (
    <section className="card report-cta">
      <span className="eyebrow">Kişiye özel</span>
      <h2 className="section-title">{bridge.heading}</h2>

      <p className="page-copy">
        {bridge.body} {bridge.freeLine}
      </p>

      <div className="inline-actions">
        <Link className="button" href={bridge.href}>
          {bridge.action}
        </Link>
        {/* Örnek rapor doğum haritası raporundan; ilişki köprüsünde ikinci
            bağlantı olarak doğum haritası aracını göstermek daha dürüst —
            oradaki metnin ne olduğunu göstermek için örnek rapora sayfanın
            kendisi zaten bağ veriyor. */}
        {isSynastry ? (
          <Link className="button--ghost" href="/dogum-haritasi">
            Önce kendi haritama bak
          </Link>
        ) : natalReportEnabled ? (
          <Link className="button--ghost" href="/ornek-rapor">
            Örnek raporu gör
          </Link>
        ) : null}
      </div>

      <p className="tiny-copy">
        Hesaplama tamamen ücretsiz ve eksiksizdir.
        {paidEnabled
          ? isSynastry
            ? ` İstersen aranızdaki açıların ne anlama geldiğini anlatan ilişki raporunu ${symbol}${price} karşılığında PDF olarak alabilirsin.`
            : ` İstersen haritanın on gezegeni tek tek yorumlayan detaylı raporunu ${symbol}${price} karşılığında PDF olarak alabilirsin — nasıl bir metin olduğunu ödemeden önce örnek raporda görebilirsin.`
          : ""}
      </p>
    </section>
  );
}
