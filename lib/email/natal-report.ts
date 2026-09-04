import {
  formatDegree,
  houseMeaningTr,
  planetNameTr,
  planetSymbol,
  type NatalChart,
} from "@/lib/astrology/natal";
import { signNameTr } from "@/lib/content/astro-basics";
import { buildNatalReading } from "@/lib/content/natal-interpretation";
import { escapeHtml, renderEmailDocument } from "./resend";

// The free chart, delivered by email.
//
// It repeats what the visitor already saw on screen, on purpose: the page is
// gone the moment they close the tab, and a chart people keep is a chart they
// forward. This mail is also the only thing that makes leaving an address feel
// like a fair trade rather than a toll.
//
// No glyph-only columns and no SVG wheel — Outlook renders neither reliably, so
// every row carries the planet's name in words and the wheel stays on the site.

const CELL = "padding:7px 10px;border-bottom:1px solid rgba(206,196,255,0.14);font-size:14px;";
const HEAD =
  "padding:7px 10px;text-align:left;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#aea8c8;font-weight:600;";

function renderPlanetTable(chart: NatalChart) {
  const rows = chart.planets
    .map(
      (planet) => `
        <tr>
          <td style="${CELL}color:#f5f2ff;">
            ${planetSymbol[planet.planet]} ${planetNameTr[planet.planet]}${
              planet.retrograde ? ' <span style="color:#ff8a6b;font-weight:700;">R</span>' : ""
            }
          </td>
          <td style="${CELL}color:#cfc9e6;">${signNameTr[planet.sign]}</td>
          <td style="${CELL}color:#8b86a6;">${formatDegree(planet.degreeInSign)}</td>
          ${chart.hasBirthTime ? `<td style="${CELL}color:#cfc9e6;">${planet.house}</td>` : ""}
        </tr>`,
    )
    .join("");

  const angles = chart.hasBirthTime
    ? `
        <tr>
          <td style="${CELL}color:#f1c96e;">Yükselen (AS)</td>
          <td style="${CELL}color:#f1c96e;">${signNameTr[chart.ascendant.sign]}</td>
          <td style="${CELL}color:#f1c96e;">${formatDegree(chart.ascendant.degreeInSign)}</td>
          <td style="${CELL}color:#f1c96e;">1</td>
        </tr>
        <tr>
          <td style="${CELL}color:#f1c96e;">Tepe noktası (MC)</td>
          <td style="${CELL}color:#f1c96e;">${signNameTr[chart.midheaven.sign]}</td>
          <td style="${CELL}color:#f1c96e;">${formatDegree(chart.midheaven.degreeInSign)}</td>
          <td style="${CELL}color:#f1c96e;">10</td>
        </tr>`
    : "";

  return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px;">
        <tr>
          <th style="${HEAD}">Gezegen</th>
          <th style="${HEAD}">Burç</th>
          <th style="${HEAD}">Derece</th>
          ${chart.hasBirthTime ? `<th style="${HEAD}">Ev</th>` : ""}
        </tr>
        ${rows}
        ${angles}
      </table>`;
}

function renderBigThree(chart: NatalChart) {
  if (!chart.hasBirthTime) return "";
  const items: Array<[string, string]> = [
    ["Güneş", signNameTr[chart.planets[0].sign]],
    ["Ay", signNameTr[chart.planets[1].sign]],
    ["Yükselen", signNameTr[chart.ascendant.sign]],
  ];
  return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
        <tr>
          ${items
            .map(
              ([label, value]) => `
          <td width="33%" style="padding:12px 10px;border:1px solid rgba(206,196,255,0.18);border-radius:14px;">
            <div style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#aea8c8;">${label}</div>
            <div style="font-size:16px;font-weight:700;color:#f5f2ff;padding-top:3px;">${value}</div>
          </td>`,
            )
            .join('<td width="8"></td>')}
        </tr>
      </table>`;
}

function renderHouses(chart: NatalChart) {
  if (!chart.hasBirthTime) return "";
  const lines = chart.planets
    .filter((planet) => planet.house > 0)
    .map(
      (planet) =>
        `<li style="margin:0 0 5px;">${planetNameTr[planet.planet]} — ${planet.house}. ev (${houseMeaningTr[planet.house]})</li>`,
    )
    .join("");

  return `
      <h2 style="margin:24px 0 10px;font-size:16px;color:#f5f2ff;">Ev yerleşimlerin</h2>
      <ul style="margin:0 0 8px;padding-left:20px;font-size:14px;line-height:1.6;color:#cfc9e6;">${lines}</ul>
      <p style="margin:0 0 20px;font-size:12px;line-height:1.6;color:#8b86a6;">
        Ev sistemi: Tam Burç (Whole Sign).
      </p>`;
}

export function renderNatalChartEmail(args: {
  chart: NatalChart;
  birthLabel: string;
  cityName: string;
  siteUrl: string;
  upsellHtml?: string;
}) {
  const { chart } = args;
  const reading = buildNatalReading(chart);
  const birthLabel = escapeHtml(args.birthLabel);
  const cityName = escapeHtml(args.cityName);
  const site = args.siteUrl.replace(/\/$/, "");

  const readingHtml = reading
    .map(
      (section) => `
      <h2 style="margin:22px 0 8px;font-size:16px;color:#f5f2ff;">${escapeHtml(section.heading)}</h2>
      <p style="margin:0;font-size:14px;line-height:1.7;color:#cfc9e6;">${escapeHtml(section.body)}</p>`,
    )
    .join("");

  const contentHtml = `
      <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#cfc9e6;">
        ${birthLabel} · ${cityName}${chart.hasBirthTime ? "" : " · doğum saati bilinmiyor"}
      </p>
      ${renderBigThree(chart)}
      ${renderPlanetTable(chart)}
      ${readingHtml}
      ${renderHouses(chart)}
      ${args.upsellHtml ?? ""}
      <p style="margin:24px 0 0;">
        <a href="${site}/dogum-haritasi"
           style="display:inline-block;padding:12px 22px;border-radius:999px;background:#8465ff;color:#ffffff;font-weight:600;font-size:14px;text-decoration:none;">
          Haritanı sitede aç
        </a>
      </p>`;

  const text = [
    `Doğum haritan — ${args.birthLabel} · ${args.cityName}`,
    chart.hasBirthTime ? "" : "(Doğum saati bilinmediği için yükselen, MC ve evler hesaplanmadı.)",
    "",
    ...chart.planets.map(
      (planet) =>
        `${planetNameTr[planet.planet]}: ${signNameTr[planet.sign]} ${formatDegree(planet.degreeInSign)}` +
        `${planet.retrograde ? " (R)" : ""}${chart.hasBirthTime ? ` — ${planet.house}. ev` : ""}`,
    ),
    chart.hasBirthTime
      ? `Yükselen: ${signNameTr[chart.ascendant.sign]} ${formatDegree(chart.ascendant.degreeInSign)}`
      : "",
    chart.hasBirthTime
      ? `Tepe noktası (MC): ${signNameTr[chart.midheaven.sign]} ${formatDegree(chart.midheaven.degreeInSign)}`
      : "",
    "",
    ...reading.flatMap((section) => [section.heading, section.body, ""]),
    `Haritanı sitede aç: ${site}/dogum-haritasi`,
    "Astrova",
  ]
    .filter((line) => line !== "")
    .join("\n");

  const html = renderEmailDocument({
    heading: "Doğum haritan hazır",
    previewText: chart.hasBirthTime
      ? `Güneş ${signNameTr[chart.planets[0].sign]} · Ay ${signNameTr[chart.planets[1].sign]} · Yükselen ${signNameTr[chart.ascendant.sign]}`
      : `Güneş ${signNameTr[chart.planets[0].sign]} · Ay ${signNameTr[chart.planets[1].sign]}`,
    contentHtml,
    footnote:
      "Bu haritayı astro-va.com üzerinden sen istedin. Listeden çıkmak istersen bu e-postayı yanıtlaman yeterli.",
  });

  return { html, text };
}

// Satıcıya gider, alıcıya değil: ödemesi ALINMIŞ bir siparişin haberi.
//
// Bu posta bir zamanlar sipariş satırı yazılır yazılmaz, yani alıcı daha ödeme
// sayfasına gitmeden gönderiliyordu. Ödeme yapılmayan her denemede de düştüğü
// için gelen kutusundaki "yeni sipariş" başlıklarının çoğu satış değildi ve
// bir süre sonra hiçbiri okunmaz oldu -- yani gerçek bir satışın haberi de
// okunmaz oldu. Artık yalnızca ödeme bildirimi imzasıyla doğrulandıktan sonra
// gönderiliyor: kutuya düşen her satır bir satış.
//
// Terk edilen sepetin ayrı bir yolu zaten var (natal_orders.reminder_sent_at
// ve netlify/functions/remind-orders.mts); onu bu postanın taklit etmesine
// gerek yok.
export function renderOrderNotificationEmail(args: {
  referenceCode: string;
  email: string;
  birthLabel: string;
  cityName: string;
  hasBirthTime: boolean;
  sunSign: string;
  moonSign: string;
  risingSign: string | null;
  /** İlişki raporu siparişlerinde ikinci kişi; doğum haritasında yok. */
  partner?: { name: string; birthLabel: string; cityName: string } | null;
  /** Sağlayıcının kendi ödeme numarası — mutabakat için. */
  paymentRef?: string | null;
}) {
  const rows: Array<[string, string]> = [
    ["Referans", args.referenceCode],
    ["Ürün", args.partner ? "İLİŞKİ RAPORU" : "Doğum haritası"],
    ["E-posta", args.email],
    ["Doğum", `${args.birthLabel} · ${args.cityName}`],
    ["Saat", args.hasBirthTime ? "biliniyor" : "BİLİNMİYOR — yükselen ve evler yok"],
    ["Güneş", args.sunSign],
    ["Ay", args.moonSign],
    ["Yükselen", args.risingSign ?? "—"],
  ];

  if (args.paymentRef) {
    rows.push(["Ödeme no", args.paymentRef]);
  }

  if (args.partner) {
    rows.push([
      "İkinci kişi",
      `${args.partner.name} — ${args.partner.birthLabel} · ${args.partner.cityName}`,
    ]);
  }

  const contentHtml = `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#cfc9e6;">
        <strong style="color:#f5f2ff;">Ödeme alındı.</strong> Rapor otomatik olarak yazılıp
        alıcının adresine gönderiliyor; senin yapman gereken bir şey yok. Bir aksilik
        çıkarsa ayrıca uyarı gelir.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
        ${rows
          .map(
            ([label, value]) => `
        <tr>
          <td style="${CELL}color:#aea8c8;width:110px;">${escapeHtml(label)}</td>
          <td style="${CELL}color:#f5f2ff;">${escapeHtml(value)}</td>
        </tr>`,
          )
          .join("")}
      </table>`;

  const text = ["Ödeme alındı. Rapor otomatik yazılıp gönderiliyor.", "", ...rows.map(([label, value]) => `${label}: ${value}`)].join("\n");

  return {
    html: renderEmailDocument({
      heading: "Ödeme alındı — rapor hazırlanıyor",
      previewText: `${args.referenceCode} · ${args.partner ? "İlişki raporu" : "Doğum haritası"}`,
      contentHtml,
      footnote: "Astrova satış bildirimi. Yalnızca ödemesi onaylanan siparişler için gönderilir.",
    }),
    text,
  };
}

// Satıcıya: "biri sipariş verdi, ödemesi geldiyse onayla."
//
// Bu posta yalnızca ödeme bildirimi ALINAMAYAN kurulumda gönderiliyor
// (lib/config/env.ts → elleOnayGerekiyor). iyzico'nun link yönteminde
// sunucumuza hiçbir şey gelmiyor; ödemenin olduğunu bilen tek yer satıcının
// iyzico bildirimi. O bildirimde alıcının adresi ve tutar var ama hangi
// haritanın satıldığı yok -- bu posta tam olarak o eksik yarısı, ve iki
// tarafı birleştiren şey alıcının e-posta adresi.
//
// Bir sipariş satırı ödemeden ÖNCE yazılıyor, yani bu postaların bir kısmı
// hiç ödenmeyecek siparişler. Bunu bilerek göze alıyoruz: alarm değil,
// arama listesi. Satıcı bu postayı kendiliğinden okumuyor -- iyzico bildirimi
// geldiğinde aynı adresi bu kutuda aratıyor ve düğmeye basıyor. Konu satırı
// bu yüzden "satış" demiyor: gerçek satış bildirimi (renderOrderNotificationEmail)
// başka bir posta ve onun okunmadan geçilmemesi gerekiyor.
export function renderPendingOrderEmail(args: {
  referenceCode: string;
  email: string;
  birthLabel: string;
  cityName: string;
  priceLabel: string;
  isSynastry: boolean;
  buyerName: string | null;
  /** İmzalı tek tıklık onay adresi; kurulum eksikse null. */
  onayUrl: string | null;
  saglayici: string;
}) {
  const rows: Array<[string, string]> = [
    ["Referans", args.referenceCode],
    ["Ürün", args.isSynastry ? "İLİŞKİ RAPORU" : "Doğum haritası"],
    ["Tutar", args.priceLabel],
    ["Alıcı", args.buyerName || "—"],
    ["E-posta", args.email || "— (ödeme sayfasında yazacak)"],
    ["Doğum", `${args.birthLabel} · ${args.cityName}`],
  ];

  const eslestirme = args.email
    ? `${args.saglayici} bildirimindeki adres ${args.email} ise bu sipariş odur.`
    : `Alıcı adresini bize vermedi; ${args.saglayici} bildirimindeki tutar ve saat bu siparişle uyuşuyorsa bu sipariş odur.`;

  const dugmeHtml = args.onayUrl
    ? `<p style="margin:0 0 22px;">
        <a href="${escapeHtml(args.onayUrl)}"
           style="display:inline-block;padding:13px 24px;border-radius:999px;background:#8465ff;color:#ffffff;font-weight:600;font-size:15px;text-decoration:none;">
          Ödeme geldi — raporu gönder
        </a>
      </p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#8b86a6;">
        Düğme bir onay ekranı açar, doğrudan göndermez. Ödemeyi göremiyorsan hiçbir şey
        yapma: sipariş beklemede kalır ve alıcıya iki saat sonra kaldığı yerden devam
        bağlantısı gider.
      </p>`
    : `<p style="margin:0;font-size:13px;line-height:1.6;color:#ff8a6b;">
        Tek tıklık onay bağlantısı üretilemedi: CRON_SECRET tanımlı değil. Bu sipariş
        onaylanamaz ve rapor hiç gönderilemez — ortam değişkenini tanımlayıp yeniden
        dağıtman gerekiyor.
      </p>`;

  const contentHtml = `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#cfc9e6;">
        Biri sipariş oluşturdu ve ödeme sayfasına gitti. <strong style="color:#f5f2ff;">Bu
        henüz bir satış değil</strong> — ${escapeHtml(args.saglayici)} link yönteminde ödeme
        haberi bize ulaşmıyor, o yüzden onayı sen veriyorsun. ${escapeHtml(eslestirme)}
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 20px;">
        ${rows
          .map(
            ([label, value]) => `
        <tr>
          <td style="${CELL}color:#aea8c8;width:110px;">${escapeHtml(label)}</td>
          <td style="${CELL}color:#f5f2ff;">${escapeHtml(value)}</td>
        </tr>`,
          )
          .join("")}
      </table>
      ${dugmeHtml}`;

  const text = [
    `Yeni sipariş — ödeme bekliyor. ${eslestirme}`,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    args.onayUrl
      ? `Ödeme geldiyse onayla:\n${args.onayUrl}`
      : "UYARI: CRON_SECRET tanımlı olmadığı için onay bağlantısı üretilemedi.",
  ].join("\n");

  return {
    html: renderEmailDocument({
      heading: "Yeni sipariş — ödeme bekliyor",
      previewText: `${args.referenceCode} · ${args.priceLabel} · ${args.email || "adres yok"}`,
      contentHtml,
      footnote:
        "Astrova sipariş bildirimi. Ödeme onayı otomatik alınamadığı için gönderiliyor.",
    }),
    text,
  };
}

// The reminder for an order that started checkout and never finished.
//
// A 'pending' row two hours old is someone who wanted the report, entered their
// birth data, clicked buy — and then hit a full card, a phone call, or second
// thoughts about a payment page they had never seen before. They are the
// warmest audience the site has, and without this they are never contacted
// again, because the free chart already went out and nothing else is scheduled.
//
// Sent once per order and never again: a second reminder converts almost
// nothing and turns a nudge into a complaint. The tone assumes the interruption
// was accidental, because it usually was — and it offers the way out first,
// since a reminder that cannot be dismissed is what gets marked as spam.
export function renderAbandonedOrderEmail(args: {
  referenceCode: string;
  birthLabel: string;
  cityName: string;
  sunSign: string;
  moonSign: string;
  risingSign: string | null;
  checkoutUrl: string;
  priceLabel: string;
}) {
  const placements = [
    `Güneş ${args.sunSign}`,
    `Ay ${args.moonSign}`,
    args.risingSign ? `Yükselen ${args.risingSign}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const text = [
    "Kişisel analizin için başlattığın sipariş yarım kaldı.",
    "",
    `Harita: ${args.birthLabel} · ${args.cityName}`,
    `Yerleşimler: ${placements}`,
    `Referans kodun: ${args.referenceCode}`,
    "",
    `Kaldığın yerden devam etmek istersen (${args.priceLabel}):`,
    args.checkoutUrl,
    "",
    "Ödemeni yaptıysan bu e-postayı yok say: onay bazen bizim tarafımızda birkaç saat",
    "gecikiyor ve raporun yine gelecek. İkinci kez ödeme yapman gerekmiyor.",
    "",
    "Fikrini değiştirdiysen de bir şey yapmana gerek yok — bir daha hatırlatmayacağız.",
    "Hesapladığın ücretsiz haritan zaten sende kalıyor.",
    "Astrova",
  ].join("\n");

  const contentHtml = `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#cfc9e6;">
        Kişisel analizin için başlattığın sipariş tamamlanmamış görünüyor.
        Haritan bizde duruyor, bilgilerini tekrar girmene gerek yok.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 20px;">
        <tr>
          <td style="${CELL}color:#aea8c8;width:110px;">Harita</td>
          <td style="${CELL}color:#f5f2ff;">${escapeHtml(args.birthLabel)} · ${escapeHtml(args.cityName)}</td>
        </tr>
        <tr>
          <td style="${CELL}color:#aea8c8;">Yerleşimler</td>
          <td style="${CELL}color:#f5f2ff;">${escapeHtml(placements)}</td>
        </tr>
        <tr>
          <td style="${CELL}color:#aea8c8;">Referans</td>
          <td style="${CELL}color:#f5f2ff;">${escapeHtml(args.referenceCode)}</td>
        </tr>
      </table>
      <p style="margin:0 0 24px;">
        <a href="${escapeHtml(args.checkoutUrl)}"
           style="display:inline-block;padding:13px 24px;border-radius:999px;background:#8465ff;color:#ffffff;font-weight:600;font-size:15px;text-decoration:none;">
          Siparişimi tamamla — ${escapeHtml(args.priceLabel)}
        </a>
      </p>
      <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#cfc9e6;">
        <strong style="color:#f5f2ff;">Ödemeni yaptıysan bu e-postayı yok say.</strong>
        Onay bazen bizim tarafımızda birkaç saat gecikiyor; raporun yine gelecek ve ikinci
        kez ödeme yapman gerekmiyor.
      </p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#8b86a6;">
        Fikrini değiştirdiysen de hiçbir şey yapmana gerek yok; bu konuda seni bir daha
        rahatsız etmeyeceğiz. Ücretsiz hesapladığın haritan her hâlükârda sende kalıyor.
      </p>`;

  return {
    html: renderEmailDocument({
      heading: "Siparişin yarım kalmış",
      previewText: `${placements} — raporun seni bekliyor.`,
      contentHtml,
      footnote: "Bu e-postayı, astro-va.com üzerinden rapor siparişi başlattığın için aldın.",
    }),
    text,
  };
}
