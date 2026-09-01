import { join } from "node:path";
import PDFDocument from "pdfkit";
import { planetNameTr } from "@/lib/astrology/natal";
import { genitive, possessed } from "@/lib/format/turkish";
import type { SynastryFacts } from "./synastry-facts";
import type { SynastryReport } from "./synastry-generate";

// İlişki raporu, PDF olarak.
//
// Doğum haritası PDF'iyle aynı çizim dili ve aynı gerekçeler (pdfkit, gömülü
// PT Sans, sembolsüz başlıklar). Ayrı bir dosya olmasının sebebi belgenin
// yapısının farklı olması: burada tek bir haritanın bölümleri değil, iki
// haritanın karşılaştırması var ve kapak da iki kişiyi göstermek zorunda.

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
  doc.font("bold").fontSize(13.5).fillColor(INK).text(text.toLocaleUpperCase("tr"), PAGE_MARGIN, doc.y, {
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

export async function renderSynastryPdf(args: {
  report: SynastryReport;
  facts: SynastryFacts;
  referenceCode: string;
}): Promise<Buffer> {
  const { report, facts } = args;
  const aName = facts.a.name;
  const bName = facts.b.name;

  const doc = new PDFDocument({
    size: "A4",
    margin: PAGE_MARGIN,
    bufferPages: true,
    info: {
      Title: `İlişki Analizi — ${aName} & ${bName}`,
      Author: "Astrova",
      Subject: "İki doğum haritasının karşılaştırması",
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

  // ── Kapak ────────────────────────────────────────────────
  doc.font("bold").fontSize(9).fillColor(ACCENT).text("ASTROVA", { characterSpacing: 2 });
  doc.y += 6;
  doc.font("bold").fontSize(24).fillColor(INK).text("İlişki Analizi", {
    width: contentWidth(doc),
  });
  doc.y += 2;
  doc.font("bold").fontSize(13).fillColor(MUTED).text(`${aName} & ${bName}`, {
    width: contentWidth(doc),
  });
  doc.y += 4;
  doc
    .font("regular")
    .fontSize(9.5)
    .fillColor(FAINT)
    .text(
      `${aName}: ${facts.a.facts.birthLabel} · ${facts.a.facts.cityName}\n` +
        `${bName}: ${facts.b.facts.birthLabel} · ${facts.b.facts.cityName}`,
      { width: contentWidth(doc), lineGap: 2 },
    );
  doc.y += 14;
  rule(doc, ACCENT);

  const boxes: Array<[string, string]> = [
    ["HESAPLANAN UYUM", `${facts.score} / 100`],
    ["KOLAYLAŞTIRAN", String(facts.harmony)],
    ["ZORLAYAN", String(facts.tension)],
  ];

  const boxWidth = (contentWidth(doc) - (boxes.length - 1) * 10) / boxes.length;
  const boxTop = doc.y;
  boxes.forEach(([label, value], index) => {
    const x = PAGE_MARGIN + index * (boxWidth + 10);
    doc
      .save()
      .roundedRect(x, boxTop, boxWidth, 46, 6)
      .strokeColor(RULE)
      .lineWidth(0.8)
      .stroke()
      .restore();
    doc.font("regular").fontSize(7.5).fillColor(FAINT).text(label, x + 10, boxTop + 9, {
      width: boxWidth - 20,
      characterSpacing: 1,
    });
    doc.font("bold").fontSize(12).fillColor(INK).text(value, x + 10, boxTop + 22, {
      width: boxWidth - 20,
    });
  });
  doc.y = boxTop + 46 + 10;

  doc
    .font("regular")
    .fontSize(8)
    .fillColor(FAINT)
    .text(
      "Puan, iki harita arasındaki açıların ağırlıklı toplamıdır — bir ölçüm, bir kader değil.",
      PAGE_MARGIN,
      doc.y,
      { width: contentWidth(doc) },
    );
  doc.y += 16;

  paragraph(doc, report.opening, INK, 11);

  // ── Temaslar ─────────────────────────────────────────────
  if (report.dynamics.length > 0) {
    heading(doc, "Aranızdaki temaslar");
    for (const item of report.dynamics) {
      const fact = facts.aspects.find((a) => a.a === item.a && a.b === item.b);
      subheading(
        doc,
        `${genitive(aName)} ${possessed(planetNameTr[item.a])} – ${genitive(bName)} ${possessed(planetNameTr[item.b])}`,
        fact ? `${fact.kindTr.toLocaleLowerCase("tr")} · ${fact.strength} (orb ${fact.orb}°)` : "",
      );
      paragraph(doc, item.text);
    }
  }

  // ── Anlatı bölümleri ─────────────────────────────────────
  const sections: Array<[string, string]> = [
    ["Duygusal ihtiyaçlar", report.emotional],
    ["Çekim", report.attraction],
    ["İletişim", report.communication],
    ["Sürtünme", report.friction],
    ["Uzun vade", report.longTerm],
  ];

  for (const [title, body] of sections) {
    heading(doc, title);
    paragraph(doc, body);
  }

  // ── Ne yapılabilir ───────────────────────────────────────
  heading(doc, "Ne yapılabilir");
  for (const item of report.advice) {
    ensureSpace(doc, 56);
    const top = doc.y;
    doc.font("bold").fontSize(10.5).fillColor(ACCENT).text("•", PAGE_MARGIN, top, { width: 12 });
    doc.font("regular").fontSize(10.5).fillColor(MUTED).text(item, PAGE_MARGIN + 14, top, {
      width: contentWidth(doc) - 14,
      lineGap: 3.2,
    });
    doc.y += 8;
  }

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
