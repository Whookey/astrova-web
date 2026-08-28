import { aspectNameTr, houseMeaningTr, planetNameTr, type NatalChart } from "@/lib/astrology/natal";
import { buildSynastry, highlightAspects } from "@/lib/astrology/synastry";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { genitive, possessed } from "@/lib/format/turkish";
import { buildChartFacts, type ChartFacts } from "./facts";

// İki haritanın karşılaştırması, modelin yorumlayabileceği ama
// türetemeyeceği olgular hâline getirilmiş hâli.
//
// Doğum haritası raporundaki bölünmenin aynısı: ./synastry hesaplar, burası
// yazıya döker, ./synastry-verify yazılanı buna karşı denetler. Tek fark,
// her cümlenin kime ait olduğunun da denetlenmesi gerekmesi — iki haritada
// "Venüs Boğa'da" tek başına ne doğru ne yanlış, kimin Venüs'ü olduğu
// söylenmeden hiçbir şey değil. Bu yüzden olgu sayfası her satırda ismi
// tekrar ediyor ve prompt de modelden aynısını istiyor.

export type PersonFacts = {
  /** Raporun bu kişiye hitap ederken kullanacağı ad. */
  name: string;
  facts: ChartFacts;
};

export type SynastryAspectFact = {
  a: PlanetKey;
  b: PlanetKey;
  kindTr: string;
  orb: number;
  strength: "çok sıkı" | "sıkı" | "orta";
};

export type OverlayFact = {
  planet: PlanetKey;
  nameTr: string;
  house: number;
  houseMeaning: string;
};

export type SynastryFacts = {
  a: PersonFacts;
  b: PersonFacts;
  /** Rapora girecek açılar, en ağırdan başlayarak. */
  aspects: SynastryAspectFact[];
  /** Rapora girmeyenler dahil, hesaplanmış tüm çapraz açılar — doğrulayıcı bunu okur. */
  allAspects: Array<{ a: PlanetKey; b: PlanetKey }>;
  aInB: OverlayFact[];
  bInA: OverlayFact[];
  score: number;
  harmony: number;
  tension: number;
  /** İkisinin de doğum saati biliniyorsa ev yerleşimleri anlamlı. */
  bothHaveBirthTime: boolean;
};

function strengthOf(orb: number): SynastryAspectFact["strength"] {
  if (orb <= 1.5) return "çok sıkı";
  if (orb <= 3.5) return "sıkı";
  return "orta";
}

export function buildSynastryFacts(args: {
  a: { name: string; chart: NatalChart; birthLabel: string; cityName: string };
  b: { name: string; chart: NatalChart; birthLabel: string; cityName: string };
}): SynastryFacts {
  const synastry = buildSynastry(args.a.chart, args.b.chart);

  const aFacts = buildChartFacts(args.a.chart, {
    birthLabel: args.a.birthLabel,
    cityName: args.a.cityName,
  });
  const bFacts = buildChartFacts(args.b.chart, {
    birthLabel: args.b.birthLabel,
    cityName: args.b.cityName,
  });

  const bothHaveBirthTime = args.a.chart.hasBirthTime && args.b.chart.hasBirthTime;

  const toOverlay = (rows: Array<{ planet: PlanetKey; house: number }>): OverlayFact[] =>
    rows
      // Ev bindirmesi kalabalık: on gezegenin hepsini yazmak olgu sayfasını
      // ikiye katlıyor ve raporun anlatacağı şey zaten kişisel gezegenler.
      .filter((row) =>
        (["sun", "moon", "venus", "mars", "saturn"] as PlanetKey[]).includes(row.planet),
      )
      .map((row) => ({
        planet: row.planet,
        nameTr: planetNameTr[row.planet],
        house: row.house,
        houseMeaning: houseMeaningTr[row.house] ?? "",
      }));

  return {
    a: { name: args.a.name, facts: aFacts },
    b: { name: args.b.name, facts: bFacts },
    aspects: highlightAspects(synastry).map((aspect) => ({
      a: aspect.a,
      b: aspect.b,
      kindTr: aspectNameTr[aspect.kind],
      orb: aspect.orb,
      strength: strengthOf(aspect.orb),
    })),
    allAspects: synastry.aspects.map((aspect) => ({ a: aspect.a, b: aspect.b })),
    aInB: bothHaveBirthTime ? toOverlay(synastry.aInB) : [],
    bInA: bothHaveBirthTime ? toOverlay(synastry.bInA) : [],
    score: synastry.score,
    harmony: synastry.harmony,
    tension: synastry.tension,
    bothHaveBirthTime,
  };
}

function personBlock(person: PersonFacts, label: string): string[] {
  const lines: string[] = [];
  const f = person.facts;

  lines.push(`--- ${label}: ${person.name} ---`);
  lines.push(`DOĞUM: ${f.birthLabel} — ${f.cityName}`);
  lines.push(
    f.hasBirthTime
      ? "DOĞUM SAATİ BİLİNİYOR: evet"
      : "DOĞUM SAATİ BİLİNMİYOR: bu kişi için yükselen ve ev yerleşimlerinden HİÇ söz etme",
  );
  const owner = genitive(person.name);

  for (const planet of f.planets) {
    lines.push(
      `- ${owner} ${possessed(planet.nameTr)}: ${planet.signTr} ${planet.degree}` +
        (f.hasBirthTime ? `, kendi haritasında ${planet.house}. ev` : "") +
        (planet.retrograde ? ", retrograd" : ""),
    );
  }
  if (f.ascendant) {
    lines.push(`- ${owner} Yükseleni: ${f.ascendant.signTr} ${f.ascendant.degree}`);
  }
  lines.push(
    `- ${person.name} element dağılımı: ${f.elements.map((e) => `${e.nameTr} ${e.count}`).join(", ")}`,
  );

  return lines;
}

/** Modele verilen olgu sayfası. Her satırda isim var; muğlaklık denetlenemez. */
export function renderSynastryFactSheet(facts: SynastryFacts): string {
  const lines: string[] = [];
  const aName = genitive(facts.a.name);
  const bName = genitive(facts.b.name);

  lines.push(...personBlock(facts.a, "BİRİNCİ KİŞİ"));
  lines.push("");
  lines.push(...personBlock(facts.b, "İKİNCİ KİŞİ"));
  lines.push("");

  lines.push("=== ARALARINDAKİ AÇILAR (yalnızca bunlar var, başka açı UYDURMA) ===");
  if (facts.aspects.length === 0) {
    lines.push(
      "- Belirgin bir çapraz açı yok. Bu da bir bulgu: ilişki gezegen temasıyla değil, " +
        "burç ve element uyumuyla kuruluyor. Uydurma açı yazmak yerine bunu anlat.",
    );
  } else {
    for (const aspect of facts.aspects) {
      lines.push(
        `- ${aName} ${planetNameTr[aspect.a]} gezegeni ile ${bName} ` +
          `${planetNameTr[aspect.b]} gezegeni ${aspect.kindTr.toLocaleLowerCase("tr")}, ` +
          `orb ${aspect.orb}° (${aspect.strength})`,
      );
    }
  }
  lines.push("");

  if (facts.bothHaveBirthTime && (facts.aInB.length > 0 || facts.bInA.length > 0)) {
    lines.push("=== EV BİNDİRMELERİ (biri diğerinin hayatının hangi alanına düşüyor) ===");
    for (const row of facts.aInB) {
      lines.push(
        `- ${aName} ${row.nameTr} gezegeni, ${bName} ${row.house}. evine düşüyor (${row.houseMeaning})`,
      );
    }
    for (const row of facts.bInA) {
      lines.push(
        `- ${bName} ${row.nameTr} gezegeni, ${aName} ${row.house}. evine düşüyor (${row.houseMeaning})`,
      );
    }
    lines.push("");
  } else {
    lines.push(
      "EV BİNDİRMESİ HESAPLANAMADI (en az birinin doğum saati bilinmiyor) — ev yerleşimlerinden söz etme.",
    );
    lines.push("");
  }

  lines.push(
    `HESAPLANAN DENGE: kolaylaştıran açı ${facts.harmony}, zorlayan açı ${facts.tension}. ` +
      `Mekanik uyum puanı: ${facts.score}/100.`,
  );
  lines.push(
    "Bu puan açı ağırlıklarının toplamıdır, bir kader ölçüsü değil. Rapor puanı tekrar " +
      "etmek zorunda değil; anlatması gereken şey puanın neden o olduğudur.",
  );

  return lines.join("\n");
}
