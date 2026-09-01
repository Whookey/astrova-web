import { planetNameTr } from "@/lib/astrology/natal";
import { publicSiteUrl } from "@/lib/config/env";
import { genitive, possessed } from "@/lib/format/turkish";
import { escapeHtml, renderEmailDocument } from "@/lib/email/resend";
import type { SynastryFacts } from "./synastry-facts";
import type { SynastryReport } from "./synastry-generate";

// İlişki raporu, e-posta olarak.
//
// Doğum haritası raporundaki karar burada da geçerli: raporun tamamı gövdede.
// PDF eki güzel ama ek açılmayabilir, indirilemeyebilir, telefonda bozuk
// görünebilir — parasını ödemiş kişi postayı açtığı saniye okumaya
// başlayabilmeli.

const H2 = "margin:26px 0 8px;font-size:16px;color:#f5f2ff;font-weight:600;";
const P = "margin:0 0 12px;font-size:14.5px;line-height:1.75;color:#cfc9e6;";
const LABEL = "font-size:11px;letter-spacing:0.07em;text-transform:uppercase;color:#aea8c8;";

const SITE_ROOT = publicSiteUrl.replace(/\/$/, "");

export function renderSynastryEmail(args: {
  report: SynastryReport;
  facts: SynastryFacts;
  reportUrl: string | null;
  referenceCode: string;
}) {
  const { report, facts } = args;
  const aName = facts.a.name;
  const bName = facts.b.name;

  const parts: string[] = [];

  parts.push(`
      <p style="${P}">
        <span style="${LABEL}">
          ${escapeHtml(aName)} — ${escapeHtml(facts.a.facts.birthLabel)} · ${escapeHtml(facts.a.facts.cityName)}<br />
          ${escapeHtml(bName)} — ${escapeHtml(facts.b.facts.birthLabel)} · ${escapeHtml(facts.b.facts.cityName)}
        </span>
      </p>`);

  // Puan kutusu. Rakam raporun başında duruyor çünkü okuyucunun ilk merak
  // ettiği şey o; hemen altındaki satır da onun ne olduğunu söylüyor, çünkü
  // açıklamasız bir rakam ürünün en kolay yanlış anlaşılan parçası.
  parts.push(`
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;">
        <tr>
          <td style="padding:14px 12px;border:1px solid rgba(206,196,255,0.18);border-radius:14px;">
            <div style="${LABEL}">Hesaplanan uyum</div>
            <div style="font-size:22px;font-weight:700;color:#f5f2ff;padding-top:3px;">${facts.score}<span style="font-size:14px;color:#aea8c8;">/100</span></div>
          </td>
          <td width="8"></td>
          <td style="padding:14px 12px;border:1px solid rgba(206,196,255,0.18);border-radius:14px;">
            <div style="${LABEL}">Kolaylaştıran</div>
            <div style="font-size:22px;font-weight:700;color:#f5f2ff;padding-top:3px;">${facts.harmony}</div>
          </td>
          <td width="8"></td>
          <td style="padding:14px 12px;border:1px solid rgba(206,196,255,0.18);border-radius:14px;">
            <div style="${LABEL}">Zorlayan</div>
            <div style="font-size:22px;font-weight:700;color:#f5f2ff;padding-top:3px;">${facts.tension}</div>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 22px;font-size:12px;line-height:1.6;color:#8b86a6;">
        Puan, iki harita arasındaki açıların ağırlıklı toplamıdır — bir ölçüm, bir kader değil.
        Asıl anlatılan şey aşağıda.
      </p>`);

  parts.push(`<p style="${P}">${escapeHtml(report.opening)}</p>`);

  if (report.dynamics.length > 0) {
    parts.push(`<h2 style="${H2}">Aranızdaki temaslar</h2>`);
    for (const item of report.dynamics) {
      const fact = facts.aspects.find((a) => a.a === item.a && a.b === item.b);
      parts.push(`
      <p style="margin:16px 0 4px;${LABEL}">
        ${escapeHtml(`${genitive(aName)} ${possessed(planetNameTr[item.a])}`)} –
        ${escapeHtml(`${genitive(bName)} ${possessed(planetNameTr[item.b])}`)}
        ${fact ? escapeHtml(fact.kindTr.toLocaleLowerCase("tr")) : ""}
      </p>
      <p style="${P}">${escapeHtml(item.text)}</p>`);
    }
  }

  const sections: Array<[string, string]> = [
    ["Duygusal ihtiyaçlar", report.emotional],
    ["Çekim", report.attraction],
    ["İletişim", report.communication],
    ["Sürtünme", report.friction],
    ["Uzun vade", report.longTerm],
  ];

  for (const [title, body] of sections) {
    parts.push(`<h2 style="${H2}">${escapeHtml(title)}</h2>`);
    parts.push(`<p style="${P}">${escapeHtml(body)}</p>`);
  }

  parts.push(`<h2 style="${H2}">Ne yapılabilir</h2>`);
  parts.push(`
      <ul style="margin:0 0 12px;padding-left:20px;font-size:14.5px;line-height:1.75;color:#cfc9e6;">
        ${report.advice.map((item) => `<li style="margin:0 0 8px;">${escapeHtml(item)}</li>`).join("")}
      </ul>`);

  if (args.reportUrl) {
    parts.push(`
      <p style="margin:26px 0 0;">
        <a href="${escapeHtml(args.reportUrl)}"
           style="display:inline-block;padding:12px 22px;border-radius:999px;background:#8465ff;color:#ffffff;font-weight:600;font-size:14px;text-decoration:none;">
          Raporu web'de aç ve PDF olarak kaydet
        </a>
      </p>
      <p style="margin:10px 0 0;font-size:12px;line-height:1.6;color:#8b86a6;">
        Bu bağlantı yalnızca sana özel. Bu postayı kaybedersen sipariş numaran ve doğum
        tarihinle
        <a href="${escapeHtml(SITE_ROOT)}/raporumu-bul" style="color:#b8a6ff;">raporumu bul</a>
        sayfasından yeniden ulaşabilirsin.
      </p>`);
  }

  const text = [
    `İlişki analiziniz — ${aName} & ${bName}`,
    `${aName}: ${facts.a.facts.birthLabel} · ${facts.a.facts.cityName}`,
    `${bName}: ${facts.b.facts.birthLabel} · ${facts.b.facts.cityName}`,
    `Sipariş: ${args.referenceCode}`,
    "",
    `Hesaplanan uyum: ${facts.score}/100 (kolaylaştıran ${facts.harmony}, zorlayan ${facts.tension})`,
    "",
    report.opening,
    "",
    ...(report.dynamics.length > 0
      ? [
          "ARANIZDAKİ TEMASLAR",
          ...report.dynamics.flatMap((item) => [
            `${genitive(aName)} ${possessed(planetNameTr[item.a])} – ${genitive(bName)} ${possessed(planetNameTr[item.b])}`,
            item.text,
            "",
          ]),
        ]
      : []),
    ...sections.flatMap(([title, body]) => [title.toLocaleUpperCase("tr"), body, ""]),
    "NE YAPILABİLİR",
    ...report.advice.map((item) => `- ${item}`),
    "",
    ...(args.reportUrl ? [`Raporun web sürümü: ${args.reportUrl}`] : []),
    `Bu postayı kaybedersen: ${SITE_ROOT}/raporumu-bul (sipariş numaran + doğum tarihin)`,
    "Astrova",
  ].join("\n");

  const html = renderEmailDocument({
    heading: `${aName} & ${bName} — ilişki raporunuz hazır`,
    previewText: `Hesaplanan uyum ${facts.score}/100 · ${facts.aspects.length} temas incelendi`,
    contentHtml: parts.join("\n"),
    footnote:
      `Sipariş numaran: ${escapeHtml(args.referenceCode)}. ` +
      "Bu rapor bilgilendirme ve kişisel içgörü amaçlıdır; tıbbi, hukuki, finansal veya " +
      "psikolojik tavsiye yerine geçmez. Soruların için bu e-postayı yanıtlayabilirsin.",
  });

  return { html, text };
}
