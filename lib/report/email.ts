import { planetNameTr, planetSymbol } from "@/lib/astrology/natal";
import { publicSiteUrl } from "@/lib/config/env";
import { escapeHtml, renderEmailDocument } from "@/lib/email/resend";
import type { ChartFacts } from "./facts";
import type { GeneratedReport } from "./generate";

// The paid report, as an email.
//
// The whole report is in the body rather than behind a link: an attachment or a
// download is one more thing that can fail, and a customer who paid should be
// reading within a second of opening the mail. The print page is offered
// afterwards for anyone who wants a file to keep.

const H2 = "margin:26px 0 8px;font-size:16px;color:#f5f2ff;font-weight:600;";
const P = "margin:0 0 12px;font-size:14.5px;line-height:1.75;color:#cfc9e6;";
const LABEL = "font-size:11px;letter-spacing:0.07em;text-transform:uppercase;color:#aea8c8;";

// E-posta tek teslim kanaliydi; ikinci kapiyi postanin kendisi de gostersin.
const SITE_ROOT = publicSiteUrl.replace(/\/$/, "");

function planetHeading(facts: ChartFacts, planet: string) {
  const fact = facts.planets.find((p) => p.planet === planet);
  if (!fact) return "";
  // Headings are built from the computed chart, never from generated text, so
  // the placement printed next to a paragraph is always the real one.
  return (
    `${planetSymbol[fact.planet]} ${fact.nameTr} — ${fact.signTr} ${fact.degree}` +
    (facts.hasBirthTime ? `, ${fact.house}. ev` : "") +
    (fact.retrograde ? " · retrograd" : "")
  );
}

export function renderReportEmail(args: {
  report: GeneratedReport;
  facts: ChartFacts;
  reportUrl: string | null;
  referenceCode: string;
}) {
  const { report, facts } = args;

  const bigThree = facts.hasBirthTime
    ? [
        ["Güneş", facts.planets[0].signTr],
        ["Ay", facts.planets[1].signTr],
        ["Yükselen", facts.ascendant?.signTr ?? "—"],
      ]
    : [
        ["Güneş", facts.planets[0].signTr],
        ["Ay", facts.planets[1].signTr],
      ];

  const parts: string[] = [];

  parts.push(`
      <p style="${P}">
        <span style="${LABEL}">${escapeHtml(facts.birthLabel)} · ${escapeHtml(facts.cityName)}</span>
      </p>`);

  parts.push(`
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;">
        <tr>${bigThree
          .map(
            ([label, value]) => `
          <td style="padding:12px 10px;border:1px solid rgba(206,196,255,0.18);border-radius:14px;">
            <div style="${LABEL}">${escapeHtml(label)}</div>
            <div style="font-size:16px;font-weight:700;color:#f5f2ff;padding-top:3px;">${escapeHtml(value)}</div>
          </td>`,
          )
          .join('<td width="8"></td>')}</tr>
      </table>`);

  parts.push(`<p style="${P}">${escapeHtml(report.opening)}</p>`);

  parts.push(`<h2 style="${H2}">Gezegenlerin</h2>`);
  for (const section of report.planets) {
    parts.push(`
      <p style="margin:16px 0 4px;${LABEL}">${escapeHtml(planetHeading(facts, section.planet))}</p>
      <p style="${P}">${escapeHtml(section.text)}</p>`);
  }

  if (report.angles && facts.ascendant && facts.midheaven) {
    parts.push(`<h2 style="${H2}">Yükselen ve tepe noktası</h2>`);
    parts.push(`
      <p style="margin:0 0 4px;${LABEL}">
        Yükselen ${escapeHtml(facts.ascendant.signTr)} ${escapeHtml(facts.ascendant.degree)} ·
        MC ${escapeHtml(facts.midheaven.signTr)} ${escapeHtml(facts.midheaven.degree)}
      </p>`);
    parts.push(`<p style="${P}">${escapeHtml(report.angles)}</p>`);
  }

  if (report.aspects.length > 0) {
    parts.push(`<h2 style="${H2}">Açıların</h2>`);
    for (const aspect of report.aspects) {
      const fact = facts.aspects.find(
        (a) => (a.a === aspect.a && a.b === aspect.b) || (a.a === aspect.b && a.b === aspect.a),
      );
      parts.push(`
      <p style="margin:16px 0 4px;${LABEL}">
        ${escapeHtml(planetNameTr[aspect.a])} – ${escapeHtml(planetNameTr[aspect.b])}
        ${fact ? escapeHtml(fact.kindTr.toLowerCase()) : ""}
      </p>
      <p style="${P}">${escapeHtml(aspect.text)}</p>`);
    }
  }

  parts.push(`<h2 style="${H2}">Element ve nitelik dengen</h2>`);
  parts.push(`
      <p style="margin:0 0 8px;${LABEL}">
        ${facts.elements.map((e) => `${escapeHtml(e.nameTr)} ${e.count}`).join(" · ")} —
        ${facts.modalities.map((m) => `${escapeHtml(m.nameTr)} ${m.count}`).join(" · ")}
      </p>`);
  parts.push(`<p style="${P}">${escapeHtml(report.balance)}</p>`);

  parts.push(`<h2 style="${H2}">Öne çıkanlar</h2>`);
  parts.push(`
      <ul style="margin:0 0 12px;padding-left:20px;font-size:14.5px;line-height:1.75;color:#cfc9e6;">
        ${report.closing.map((item) => `<li style="margin:0 0 8px;">${escapeHtml(item)}</li>`).join("")}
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
        Bu bağlantı yalnızca sana özel. Sayfayı açıp yazdır menüsünden
        &ldquo;PDF olarak kaydet&rdquo; diyerek dosya olarak saklayabilirsin.
        Bu postayı kaybedersen sipariş numaran ve doğum tarihinle
        <a href="${escapeHtml(SITE_ROOT)}/raporumu-bul" style="color:#b8a6ff;">raporumu bul</a>
        sayfasından yeniden ulaşabilirsin.
      </p>`);
  }

  const text = [
    `Doğum haritası raporun — ${args.facts.birthLabel} · ${args.facts.cityName}`,
    `Sipariş: ${args.referenceCode}`,
    "",
    report.opening,
    "",
    "GEZEGENLERİN",
    ...report.planets.flatMap((section) => [
      planetHeading(facts, section.planet),
      section.text,
      "",
    ]),
    ...(report.angles ? ["YÜKSELEN VE TEPE NOKTASI", report.angles, ""] : []),
    ...(report.aspects.length
      ? [
          "AÇILARIN",
          ...report.aspects.flatMap((a) => [
            `${planetNameTr[a.a]} – ${planetNameTr[a.b]}`,
            a.text,
            "",
          ]),
        ]
      : []),
    "ELEMENT VE NİTELİK DENGEN",
    report.balance,
    "",
    "ÖNE ÇIKANLAR",
    ...report.closing.map((item) => `- ${item}`),
    "",
    ...(args.reportUrl ? [`Raporun web sürümü: ${args.reportUrl}`] : []),
    `Bu postayı kaybedersen: ${SITE_ROOT}/raporumu-bul (sipariş numaran + doğum tarihin)`,
    "Astrova",
  ].join("\n");

  const html = renderEmailDocument({
    heading: "Doğum haritası raporun hazır",
    previewText: `${facts.planets[0].signTr} Güneş · ${facts.planets[1].signTr} Ay${
      facts.ascendant ? ` · ${facts.ascendant.signTr} yükselen` : ""
    }`,
    contentHtml: parts.join("\n"),
    footnote:
      `Sipariş numaran: ${escapeHtml(args.referenceCode)}. ` +
      "Bu rapor bilgilendirme ve kişisel içgörü amaçlıdır; tıbbi, hukuki, finansal veya " +
      "psikolojik tavsiye yerine geçmez. Soruların için bu e-postayı yanıtlayabilirsin.",
  });

  return { html, text };
}
