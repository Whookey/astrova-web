import { join } from "node:path";
import PDFDocument from "pdfkit";
import { planetNameTr } from "@/lib/astrology/natal";
import type { ChartFacts } from "./facts";
import type { GeneratedReport } from "./generate";

// The report as a PDF file.
//
// pdfkit rather than a headless browser: a browser binary is tens of megabytes
// and a cold start of several seconds inside a function that is already waiting
// on a model call. This draws the document directly.
//
// The font is embedded from a file we ship. It has to be: the PDF standard
// fourteen use WinAnsi encoding, which has no ğ, ş or ı, so anything relying on
// them would hand a Turkish customer a page full of broken words. PT Sans is
// OFL-licensed, static (variable fonts crash pdfkit's subsetter) and carries the
// full Latin Extended set.

const FONT_DIR = join(process.cwd(), "assets", "fonts");
const REGULAR = join(FONT_DIR, "PTSans-Regular.ttf");
const BOLD = join(FONT_DIR, "PTSans-Bold.ttf");

const PAGE_MARGIN = 56;
const INK = "#14121f";
const MUTED = "#4a4560";
const FAINT = "#7b7590";
const ACCENT = "#7a5bd6";
const RULE = "#d8d3e6";

type Doc = InstanceType<typeof PDFDocument>;

function contentWidth(doc: Doc) {
  return doc.page.width - PAGE_MARGIN * 2;
}

function remaining(doc: Doc) {
  return doc.page.height - PAGE_MARGIN - doc.y;
}

/** Starts a new page when the next block would not fit — keeps headings with their text. */
function ensureSpace(doc: Doc, needed: number) {
  if (remaining(doc) < needed) doc.addPage();
}

function rule(doc: Doc, color = RULE) {
  doc
    .save()
    .strokeColor(color)
    .lineWidth(0.6)
    .moveTo(PAGE_MARGIN, doc.y)
    .lineTo(doc.page.width - PAGE_MARGIN, doc.y)
    .stroke()
    .restore();
  doc.y += 12;
}

function heading(doc: Doc, text: string) {
  ensureSpace(doc, 90);
  doc.font("bold").fontSize(13.5).fillColor(INK).text(text.toUpperCase(), PAGE_MARGIN, doc.y, {
    width: contentWidth(doc),
    characterSpacing: 0.7,
  });
  doc.y += 4;
  rule(doc);
}

function subheading(doc: Doc, title: string, detail: string) {
  ensureSpace(doc, 72);
  doc.font("bold").fontSize(11).fillColor(INK).text(title, PAGE_MARGIN, doc.y, {
    width: contentWidth(doc),
  });
  if (detail) {
    doc.font("regular").fontSize(8.5).fillColor(FAINT).text(detail, PAGE_MARGIN, doc.y + 1, {
      width: contentWidth(doc),
      characterSpacing: 0.4,
    });
  }
  doc.y += 5;
}

function paragraph(doc: Doc, text: string, color = MUTED, size = 10.5) {
  doc.font("regular").fontSize(size).fillColor(color).text(text, PAGE_MARGIN, doc.y, {
    width: contentWidth(doc),
    align: "left",
    lineGap: 3.2,
  });
  doc.y += 10;
}

export async function renderReportPdf(args: {
  report: GeneratedReport;
  facts: ChartFacts;
  referenceCode: string;
}): Promise<Buffer> {
  const { report, facts } = args;

  const doc = new PDFDocument({
    size: "A4",
    margin: PAGE_MARGIN,
    bufferPages: true,
    info: {
      Title: `Doğum Haritası Analizi — ${facts.birthLabel}`,
      Author: "Astrova",
      Subject: "Kişiye özel doğum haritası yorumu",
      Creator: "astro-va.com",
    },
  });

  doc.registerFont("regular", REGULAR);
  doc.registerFont("bold", BOLD);

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve, reject) => {
    doc.on("end", () => resolve());
    doc.on("error", reject);
  });

  // ── Cover block ──────────────────────────────────────────
  doc.font("bold").fontSize(9).fillColor(ACCENT).text("ASTROVA", { characterSpacing: 2 });
  doc.y += 6;
  doc.font("bold").fontSize(24).fillColor(INK).text("Doğum Haritası Analizi", {
    width: contentWidth(doc),
  });
  doc.y += 2;
  doc
    .font("regular")
    .fontSize(11)
    .fillColor(MUTED)
    .text(`${facts.birthLabel} · ${facts.cityName}`, { width: contentWidth(doc) });
  doc.y += 14;
  rule(doc, ACCENT);

  // Headline placements, drawn from the chart rather than the generated text.
  const triad: Array<[string, string]> = [
    ["GÜNEŞ", `${facts.planets[0].signTr} ${facts.planets[0].degree}`],
    ["AY", `${facts.planets[1].signTr} ${facts.planets[1].degree}`],
  ];
  if (facts.ascendant) {
    triad.push(["YÜKSELEN", `${facts.ascendant.signTr} ${facts.ascendant.degree}`]);
  }

  const boxWidth = (contentWidth(doc) - (triad.length - 1) * 10) / triad.length;
  const boxTop = doc.y;
  triad.forEach(([label, value], index) => {
    const x = PAGE_MARGIN + index * (boxWidth + 10);
    doc.save().roundedRect(x, boxTop, boxWidth, 46, 6).strokeColor(RULE).lineWidth(0.8).stroke().restore();
    doc.font("regular").fontSize(7.5).fillColor(FAINT).text(label, x + 10, boxTop + 9, {
      width: boxWidth - 20,
      characterSpacing: 1,
    });
    doc.font("bold").fontSize(12).fillColor(INK).text(value, x + 10, boxTop + 22, {
      width: boxWidth - 20,
    });
  });
  doc.y = boxTop + 46 + 18;

  paragraph(doc, report.opening, INK, 11);

  // ── Planets ──────────────────────────────────────────────
  heading(doc, "Gezegenlerin");
  for (const section of report.planets) {
    const fact = facts.planets.find((p) => p.planet === section.planet);
    if (!fact) continue;
    const detail =
      `${fact.signTr} ${fact.degree}` +
      (facts.hasBirthTime ? ` · ${fact.house}. ev (${fact.houseMeaning})` : "") +
      (fact.retrograde ? " · retrograd" : "");
    // No glyphs here. PT Sans has no astrological symbols (U+2609 and friends)
    // and pdfkit does not fall back to another font per character, so ☉ would
    // print as a hollow box — the kind of detail that makes a paid document
    // look unfinished. The name and the placement carry it.
    subheading(doc, fact.nameTr, detail);
    paragraph(doc, section.text);
  }

  // ── Angles ───────────────────────────────────────────────
  if (report.angles && facts.ascendant && facts.midheaven) {
    heading(doc, "Yükselen ve tepe noktası");
    subheading(
      doc,
      `Yükselen ${facts.ascendant.signTr}`,
      `AS ${facts.ascendant.degree} · MC ${facts.midheaven.signTr} ${facts.midheaven.degree}` +
        (facts.chartRuler
          ? ` · harita yöneticisi ${facts.chartRuler.nameTr}, ${facts.chartRuler.house}. ev`
          : ""),
    );
    paragraph(doc, report.angles);
  }

  // ── Aspects ──────────────────────────────────────────────
  if (report.aspects.length > 0) {
    heading(doc, "Açıların");
    for (const aspect of report.aspects) {
      const fact = facts.aspects.find(
        (a) => (a.a === aspect.a && a.b === aspect.b) || (a.a === aspect.b && a.b === aspect.a),
      );
      subheading(
        doc,
        `${planetNameTr[aspect.a]} – ${planetNameTr[aspect.b]}`,
        fact ? `${fact.kindTr.toLowerCase()} · ${fact.strength} (orb ${fact.orb}°)` : "",
      );
      paragraph(doc, aspect.text);
    }
  }

  // ── Balance ──────────────────────────────────────────────
  heading(doc, "Element ve nitelik dengen");
  subheading(
    doc,
    facts.elements.map((e) => `${e.nameTr} ${e.count}`).join("   ·   "),
    facts.modalities.map((m) => `${m.nameTr} ${m.count}`).join("   ·   "),
  );
  paragraph(doc, report.balance);

  // ── Closing ──────────────────────────────────────────────
  heading(doc, "Öne çıkanlar");
  for (const item of report.closing) {
    ensureSpace(doc, 56);
    const top = doc.y;
    doc.font("bold").fontSize(10.5).fillColor(ACCENT).text("•", PAGE_MARGIN, top, { width: 12 });
    doc.font("regular").fontSize(10.5).fillColor(MUTED).text(item, PAGE_MARGIN + 14, top, {
      width: contentWidth(doc) - 14,
      lineGap: 3.2,
    });
    doc.y += 8;
  }

  // The disclaimer belongs in the file itself, not only in the covering email —
  // the PDF is the thing that gets kept, forwarded and reread.
  ensureSpace(doc, 70);
  doc.y += 10;
  rule(doc);
  doc
    .font("regular")
    .fontSize(7.5)
    .fillColor(FAINT)
    .text(
      "Gezegen konumları standart astronomik serilerle hesaplanmıştır; ev sistemi Tam Burç (Whole Sign). " +
        "Bu rapor bilgilendirme ve kişisel içgörü amaçlıdır; tıbbi, hukuki, finansal veya psikolojik tavsiye yerine geçmez.",
      PAGE_MARGIN,
      doc.y,
      { width: contentWidth(doc), lineGap: 1.5 },
    );

  // ── Footer on every page ─────────────────────────────────
  // Footers sit below the bottom margin, and pdfkit starts a fresh page the
  // moment text crosses it — which silently tripled the page count. Dropping
  // the bottom margin for the duration is the documented way to draw there.
  const range = doc.bufferedPageRange();
  const bottomMargin = doc.page.margins.bottom;

  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;

    const footerY = doc.page.height - PAGE_MARGIN + 18;
    doc
      .font("regular")
      .fontSize(7.5)
      .fillColor(FAINT)
      .text(`astro-va.com · Sipariş ${args.referenceCode}`, PAGE_MARGIN, footerY, {
        width: contentWidth(doc) - 60,
        lineBreak: false,
      })
      .text(`${i - range.start + 1} / ${range.count}`, doc.page.width - PAGE_MARGIN - 60, footerY, {
        width: 60,
        align: "right",
        lineBreak: false,
      });

    doc.page.margins.bottom = bottomMargin;
  }

  doc.end();
  await finished;
  return Buffer.concat(chunks);
}
