import {
  aspectNameTr,
  formatDegree,
  houseMeaningTr,
  planetNameTr,
  type AspectKind,
  type NatalChart,
} from "@/lib/astrology/natal";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { elementTr, modalityTr, signNameTr } from "@/lib/content/astro-basics";

// The chart, restated as facts a language model may interpret but must never
// derive, alter or extend.
//
// This split is the whole safety model. The ephemeris is measured against real
// sky events — three solar eclipses inside 0.07°, the 2020 great conjunction at
// 0.049° — and it stays the only source of positions. A model asked to work out
// where Mercury was in 1990 will confidently get it wrong, and the customer has
// already paid by then. So it is handed the finished chart and asked for
// meaning, nothing else.
//
// Everything here is also what ./verify checks the generated text against.

export const signRulerKey: Record<ZodiacSign, PlanetKey> = {
  aries: "mars",
  taurus: "venus",
  gemini: "mercury",
  cancer: "moon",
  leo: "sun",
  virgo: "mercury",
  libra: "venus",
  scorpio: "pluto",
  sagittarius: "jupiter",
  capricorn: "saturn",
  aquarius: "uranus",
  pisces: "neptune",
};

export type PlanetFact = {
  planet: PlanetKey;
  nameTr: string;
  sign: ZodiacSign;
  signTr: string;
  degree: string;
  house: number;
  houseMeaning: string;
  retrograde: boolean;
};

export type AspectFact = {
  a: PlanetKey;
  b: PlanetKey;
  kind: AspectKind;
  kindTr: string;
  orb: number;
  /** Tight aspects describe a chart; loose ones are background. */
  strength: "çok sıkı" | "sıkı" | "orta" | "geniş";
};

export type ChartFacts = {
  hasBirthTime: boolean;
  birthLabel: string;
  cityName: string;
  planets: PlanetFact[];
  ascendant: { sign: ZodiacSign; signTr: string; degree: string; nearCusp: boolean } | null;
  midheaven: { sign: ZodiacSign; signTr: string; degree: string } | null;
  /** Ruler of the rising sign, and where it sits — the chart's centre of gravity. */
  chartRuler: { planet: PlanetKey; nameTr: string; signTr: string; house: number } | null;
  aspects: AspectFact[];
  elements: Array<{ key: string; nameTr: string; count: number }>;
  modalities: Array<{ key: string; nameTr: string; count: number }>;
  /** Three or more bodies in one sign — the loudest single feature of a chart. */
  stelliums: Array<{ signTr: string; house: number | null; planets: string[] }>;
  retrogrades: string[];
  /** Houses holding no planet. Named so the report can say so plainly rather than inventing content. */
  emptyHouses: number[];
};

function strengthOf(orb: number): AspectFact["strength"] {
  if (orb <= 1) return "çok sıkı";
  if (orb <= 3) return "sıkı";
  if (orb <= 5) return "orta";
  return "geniş";
}

export function buildChartFacts(
  chart: NatalChart,
  meta: { birthLabel: string; cityName: string },
): ChartFacts {
  const planets: PlanetFact[] = chart.planets.map((p) => ({
    planet: p.planet,
    nameTr: planetNameTr[p.planet],
    sign: p.sign,
    signTr: signNameTr[p.sign],
    degree: formatDegree(p.degreeInSign),
    house: p.house,
    houseMeaning: p.house > 0 ? houseMeaningTr[p.house] : "",
    retrograde: p.retrograde,
  }));

  const bySign = new Map<ZodiacSign, PlanetFact[]>();
  for (const p of planets) {
    bySign.set(p.sign, [...(bySign.get(p.sign) ?? []), p]);
  }

  const stelliums = [...bySign.entries()]
    .filter(([, group]) => group.length >= 3)
    .map(([sign, group]) => ({
      signTr: signNameTr[sign],
      house: chart.hasBirthTime ? group[0].house : null,
      planets: group.map((p) => p.nameTr),
    }));

  const occupied = new Set(planets.filter((p) => p.house > 0).map((p) => p.house));
  const emptyHouses = chart.hasBirthTime
    ? Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => !occupied.has(h))
    : [];

  const chartRuler = (() => {
    if (!chart.hasBirthTime) return null;
    const key = signRulerKey[chart.ascendant.sign];
    const found = planets.find((p) => p.planet === key);
    if (!found) return null;
    return {
      planet: key,
      nameTr: found.nameTr,
      signTr: found.signTr,
      house: found.house,
    };
  })();

  return {
    hasBirthTime: chart.hasBirthTime,
    birthLabel: meta.birthLabel,
    cityName: meta.cityName,
    planets,
    ascendant: chart.hasBirthTime
      ? {
          sign: chart.ascendant.sign,
          signTr: signNameTr[chart.ascendant.sign],
          degree: formatDegree(chart.ascendant.degreeInSign),
          nearCusp: chart.ascendant.nearCusp,
        }
      : null,
    midheaven: chart.hasBirthTime
      ? {
          sign: chart.midheaven.sign,
          signTr: signNameTr[chart.midheaven.sign],
          degree: formatDegree(chart.midheaven.degreeInSign),
        }
      : null,
    chartRuler,
    // Only aspects inside 6° reach the report. Wider ones are real but too faint
    // to write a paragraph about without padding, and padding is what makes a
    // paid report feel worthless.
    aspects: chart.aspects
      .filter((a) => a.orb <= 6)
      .map((a) => ({
        a: a.a,
        b: a.b,
        kind: a.kind,
        kindTr: aspectNameTr[a.kind],
        orb: Number(a.orb.toFixed(2)),
        strength: strengthOf(a.orb),
      })),
    elements: [
      { key: "fire", nameTr: elementTr.fire, count: chart.elementCounts.fire },
      { key: "earth", nameTr: elementTr.earth, count: chart.elementCounts.earth },
      { key: "air", nameTr: elementTr.air, count: chart.elementCounts.air },
      { key: "water", nameTr: elementTr.water, count: chart.elementCounts.water },
    ],
    modalities: [
      { key: "cardinal", nameTr: modalityTr.cardinal, count: chart.modalityCounts.cardinal },
      { key: "fixed", nameTr: modalityTr.fixed, count: chart.modalityCounts.fixed },
      { key: "mutable", nameTr: modalityTr.mutable, count: chart.modalityCounts.mutable },
    ],
    stelliums,
    retrogrades: planets.filter((p) => p.retrograde).map((p) => p.nameTr),
    emptyHouses,
  };
}

/** The fact sheet handed to the model, verbatim. Plain text on purpose: it has to be unambiguous, not pretty. */
export function renderFactSheet(facts: ChartFacts): string {
  const lines: string[] = [];

  lines.push(`DOĞUM: ${facts.birthLabel} — ${facts.cityName}`);
  lines.push(
    facts.hasBirthTime
      ? "DOĞUM SAATİ BİLİNİYOR: evet (yükselen, MC ve ev yerleşimleri geçerli)"
      : "DOĞUM SAATİ BİLİNMİYOR: yükselen, MC ve ev yerleşimleri HESAPLANAMAZ — bunlardan hiç söz etme",
  );
  lines.push("");

  lines.push("GEZEGEN KONUMLARI (kesin, değiştirilemez):");
  for (const p of facts.planets) {
    lines.push(
      `- ${p.nameTr}: ${p.signTr} burcu ${p.degree}` +
        (facts.hasBirthTime ? `, ${p.house}. ev (${p.houseMeaning})` : "") +
        (p.retrograde ? ", RETROGRAD" : ""),
    );
  }
  lines.push("");

  if (facts.ascendant && facts.midheaven) {
    lines.push("AÇILAR (yükselen ve tepe noktası):");
    lines.push(
      `- Yükselen (AS): ${facts.ascendant.signTr} ${facts.ascendant.degree}` +
        (facts.ascendant.nearCusp ? " — burç sınırına çok yakın" : ""),
    );
    lines.push(`- Tepe noktası (MC): ${facts.midheaven.signTr} ${facts.midheaven.degree}`);
    if (facts.chartRuler) {
      lines.push(
        `- Harita yöneticisi: ${facts.chartRuler.nameTr} (yükselen burcun yöneticisi), ` +
          `${facts.chartRuler.signTr} burcunda ve ${facts.chartRuler.house}. evde`,
      );
    }
    lines.push("");
  }

  lines.push("GEZEGEN AÇILARI (yalnızca bunlar var, başka açı UYDURMA):");
  if (facts.aspects.length === 0) {
    lines.push("- Belirgin açı yok.");
  } else {
    for (const a of facts.aspects) {
      lines.push(
        `- ${planetNameTr[a.a]} – ${planetNameTr[a.b]} ${a.kindTr.toLowerCase()}, orb ${a.orb}° (${a.strength})`,
      );
    }
  }
  lines.push("");

  lines.push(
    `ELEMENT DAĞILIMI: ${facts.elements.map((e) => `${e.nameTr} ${e.count}`).join(", ")} (toplam 10)`,
  );
  lines.push(
    `NİTELİK DAĞILIMI: ${facts.modalities.map((m) => `${m.nameTr} ${m.count}`).join(", ")} (toplam 10)`,
  );

  if (facts.retrogrades.length > 0) {
    lines.push(`RETROGRAD GEZEGENLER: ${facts.retrogrades.join(", ")}`);
  } else {
    lines.push("RETROGRAD GEZEGEN YOK.");
  }

  if (facts.stelliums.length > 0) {
    for (const s of facts.stelliums) {
      lines.push(
        `STELLIUM: ${s.signTr} burcunda ${s.planets.join(", ")}` +
          (s.house ? ` (${s.house}. ev)` : ""),
      );
    }
  }

  if (facts.emptyHouses.length > 0) {
    lines.push(
      `GEZEGEN İÇERMEYEN EVLER: ${facts.emptyHouses.join(", ")}. ` +
        "Boş ev eksiklik demek değildir; bu evlerden söz edeceksen yalnızca ev başlangıcının burcu ve yöneticisinin konumu üzerinden konuş.",
    );
  }

  return lines.join("\n");
}

/** Sign name → key, for the verifier. Includes the forms Turkish suffixes produce. */
export const SIGN_LOOKUP: ReadonlyArray<{ sign: ZodiacSign; nameTr: string }> = zodiacSigns.map(
  (sign) => ({ sign, nameTr: signNameTr[sign] }),
);
