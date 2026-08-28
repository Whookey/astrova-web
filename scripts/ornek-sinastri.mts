// Yayina acik ornek iliski raporunu uretir.
//
// Metin elle yazilmiyor: gercek uretim hatti (generateSynastryReport) ayni
// istem ve ayni dogrulayiciyla calisiyor, cikan JSON oldugu gibi
// lib/content/sample-synastry.ts icine yaziliyor. Vitrindeki ornegin
// musteriye giden seyden farkli olmasi, vitrini yalana cevirir.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// .env.local'i yukle: Next bunu kendisi okuyor, duz bir node betigi okumuyor.
for (const dosya of [".env.local", ".env"]) {
  try {
    for (const satir of readFileSync(join(process.cwd(), dosya), "utf-8").split(/\r?\n/)) {
      const eslesme = /^([A-Z0-9_]+)=(.*)$/.exec(satir.trim());
      if (eslesme && !process.env[eslesme[1]]) {
        process.env[eslesme[1]] = eslesme[2].replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    // Dosya yoksa sorun degil.
  }
}

const { findCity } = await import("@/lib/astrology/cities");
const { buildNatalChart } = await import("@/lib/astrology/natal");
const { buildSynastryFacts } = await import("@/lib/report/synastry-facts");
const { generateSynastryReport } = await import("@/lib/report/synastry-generate");
const { renderSynastryPdf } = await import("@/lib/report/synastry-pdf");

function chart(date: string, time: string, city: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const c = findCity(city);
  return {
    city: c,
    chart: buildNatalChart({
      year: y, month: m, day: d, hour: h, minute: mi,
      latitude: c.latitude, longitude: c.longitude, hasBirthTime: true,
    }),
  };
}

const a = chart("1994-03-12", "07:45", "İstanbul");
const b = chart("1992-11-11", "16:20", "İzmir");

const facts = buildSynastryFacts({
  a: { name: "Deniz", chart: a.chart, birthLabel: "12 Mart 1994, 07:45", cityName: a.city.name },
  b: { name: "Selin", chart: b.chart, birthLabel: "11 Kasım 1992, 16:20", cityName: b.city.name },
});

console.log(`puan ${facts.score} · uyum ${facts.harmony} · gerilim ${facts.tension}`);

// Model gecici olarak 503 dondugunde tek deneme yetmiyor; uretim tarafinda bu
// isi sipurge yapiyor, burada dongu yapiyor.
const DENEME = Number(process.env.DENEME ?? 8);
let sonuc = await generateSynastryReport(facts);
for (let i = 2; i <= DENEME && !sonuc.ok; i += 1) {
  console.log(`  ${i - 1}. deneme basarisiz: ${sonuc.reason}`);
  if (sonuc.violations?.length) {
    for (const ihlal of sonuc.violations.slice(0, 5)) console.log("   ·", JSON.stringify(ihlal));
  }
  await new Promise((r) => setTimeout(r, 4000));
  sonuc = await generateSynastryReport(facts);
}

if (!sonuc.ok) {
  console.error("uretilemedi:", sonuc.reason);
  process.exit(1);
}

const rapor = sonuc.report;
console.log(`uretildi: ${rapor.model} · ${rapor.dynamics.length} dinamik · ${rapor.advice.length} oneri`);

const OUT = join(process.cwd(), "..", "shopier", "kaynak");
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "sinastri-rapor.json"), JSON.stringify(rapor, null, 2), "utf-8");

const pdf = await renderSynastryPdf({ report: rapor, facts, referenceCode: "ASTV-ORNEK" });
writeFileSync(join(OUT, "iliski-raporu-ornek.pdf"), pdf);
console.log("iliski-raporu-ornek.pdf", pdf.length, "bayt");
