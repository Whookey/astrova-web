// Shopier vitrini icin ornek PDF'leri uretir.
//
// Ikisi de gercek uretim hattindan geciyor: ayni olgu sayfasi, ayni sablon,
// ayni yazi tipi. Vitrinde gosterilen sayfa, musteriye giden sayfanin
// kendisi olmali -- yeniden cizilmis bir "temsili gorsel" degil.
//
// fulfil.ts ice aktarilmiyor: o dosya Supabase istemcisini cekiyor ve bu
// betigin veritabaniyla isi yok.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findCity } from "@/lib/astrology/cities";
import { buildNatalChart } from "@/lib/astrology/natal";
import { SAMPLE_BIRTH, SAMPLE_REPORT } from "@/lib/content/sample-report";
import { buildChartFacts } from "@/lib/report/facts";
import { renderReportPdf } from "@/lib/report/pdf";
import { buildSynastryFacts, renderSynastryFactSheet } from "@/lib/report/synastry-facts";

const OUT = join(process.cwd(), "..", "shopier", "kaynak");
mkdirSync(OUT, { recursive: true });

function chart(date: string, time: string | null, city: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time ? time.split(":").map(Number) : [12, 0];
  const found = findCity(city);
  return {
    chart: buildNatalChart({
      year, month, day, hour, minute,
      latitude: found.latitude,
      longitude: found.longitude,
      hasBirthTime: time !== null,
    }),
    city: found,
  };
}

// ── 1. Dogum haritasi raporu ────────────────────────────────
const one = chart(SAMPLE_BIRTH.birth_date, SAMPLE_BIRTH.birth_time.slice(0, 5), SAMPLE_BIRTH.birth_city);
const facts = buildChartFacts(one.chart, {
  birthLabel: "12 Mart 1994, 07:45",
  cityName: one.city.name,
});
const pdf = await renderReportPdf({
  report: SAMPLE_REPORT,
  facts,
  referenceCode: "ASTV-ORNEK",
});
writeFileSync(join(OUT, "dogum-haritasi-ornek.pdf"), pdf);
console.log("dogum-haritasi-ornek.pdf", pdf.length, "bayt");

// ── 2. Iliski raporu icin olgu sayfasi ──────────────────────
const a = chart("1994-03-12", "07:45", "İstanbul");
const b = chart("1991-09-28", "16:20", "İzmir");

const synFacts = buildSynastryFacts({
  a: { name: "Deniz", chart: a.chart, birthLabel: "12 Mart 1994, 07:45", cityName: a.city.name },
  b: { name: "Selin", chart: b.chart, birthLabel: "28 Eylül 1991, 16:20", cityName: b.city.name },
});

writeFileSync(join(OUT, "sinastri-olgular.txt"), renderSynastryFactSheet(synFacts), "utf-8");
console.log("puan:", synFacts.score, "| uyum:", synFacts.harmony, "| gerilim:", synFacts.tension);
