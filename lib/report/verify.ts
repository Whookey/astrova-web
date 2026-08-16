import { aspectNameTr, planetNameTr, type AspectKind } from "@/lib/astrology/natal";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { signNameTr } from "@/lib/content/astro-basics";
import type { ZodiacSign } from "@/lib/domain/astrova";
import type { ChartFacts } from "./facts";

// Mechanical fact-checking of generated prose against the computed chart.
//
// "Nothing invented" cannot be a hope pinned on a prompt. A model told to
// interpret a chart will still occasionally write that Mercury is in Gemini
// when it is in Cancer, and the reader has paid for the report by then. So
// every claim the text makes about a placement is parsed back out and compared
// against the ephemeris. A mismatch fails the report and it is generated again.
//
// The parser is deliberately biased toward over-matching. A false positive
// costs one extra generation; a false negative ships a wrong chart.

const SENTENCE_BREAK = /[.!?;\n]/;

// How far after a planet name a claim can still be about that planet.
const CLAIM_WINDOW = 45;
const ASPECT_WINDOW = 70;

type TokenKind = "planet" | "sign" | "house" | "aspect";

type Token = {
  kind: TokenKind;
  index: number;
  end: number;
  planet?: PlanetKey;
  sign?: ZodiacSign;
  house?: number;
  aspect?: AspectKind;
};

/**
 * Matches a Turkish proper noun plus whatever case suffix follows it —
 * "İkizler", "İkizler'de", "İkizlerde", "Boğa'nın" all resolve to the base name.
 * Trailing letters are capped so the pattern cannot swallow the next word.
 */
function properNounPattern(name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}])${escaped}(?:['’]?\\p{L}{0,6})?(?![\\p{L}])`, "gu");
}

const PLANET_KEYS: PlanetKey[] = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
  "pluto",
];

const SIGN_KEYS: ZodiacSign[] = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
];

const ASPECT_KEYS: AspectKind[] = ["conjunction", "sextile", "square", "trine", "opposition"];

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];

  for (const planet of PLANET_KEYS) {
    for (const m of text.matchAll(properNounPattern(planetNameTr[planet]))) {
      tokens.push({ kind: "planet", planet, index: m.index, end: m.index + m[0].length });
    }
  }

  for (const sign of SIGN_KEYS) {
    for (const m of text.matchAll(properNounPattern(signNameTr[sign]))) {
      tokens.push({ kind: "sign", sign, index: m.index, end: m.index + m[0].length });
    }
  }

  for (const aspect of ASPECT_KEYS) {
    for (const m of text.matchAll(properNounPattern(aspectNameTr[aspect]))) {
      tokens.push({ kind: "aspect", aspect, index: m.index, end: m.index + m[0].length });
    }
  }
  // Aspect words also appear lowercase mid-sentence ("… kare açısı").
  for (const [aspect, word] of [
    ["conjunction", "kavuşum"],
    ["sextile", "altmışlık"],
    ["square", "kare"],
    ["trine", "üçgen"],
    ["opposition", "karşıt"],
  ] as Array<[AspectKind, string]>) {
    for (const m of text.matchAll(new RegExp(`(?<![\\p{L}])${word}(?:\\p{L}{0,6})?(?![\\p{L}])`, "gu"))) {
      tokens.push({ kind: "aspect", aspect, index: m.index, end: m.index + m[0].length });
    }
  }

  for (const m of text.matchAll(/(?<![\p{L}\d])(\d{1,2})\s*\.\s*ev(?:\p{L}{0,6})?(?![\p{L}])/gu)) {
    tokens.push({
      kind: "house",
      house: Number(m[1]),
      index: m.index,
      end: m.index + m[0].length,
    });
  }

  return tokens.sort((a, b) => a.index - b.index || a.end - b.end);
}

export type Violation = { kind: string; detail: string };

export function verifyAgainstChart(text: string, facts: ChartFacts): Violation[] {
  const violations: Violation[] = [];
  const tokens = tokenize(text);

  const signOf = new Map(facts.planets.map((p) => [p.planet, p.sign]));
  const houseOf = new Map(facts.planets.map((p) => [p.planet, p.house]));

  const aspectSet = new Set(
    facts.aspects.flatMap((a) => [`${a.a}|${a.b}|${a.kind}`, `${a.b}|${a.a}|${a.kind}`]),
  );
  const aspectPairSet = new Set(
    facts.aspects.flatMap((a) => [`${a.a}|${a.b}`, `${a.b}|${a.a}`]),
  );

  let lastPlanet: Token | null = null;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];

    // A sentence boundary between the planet and the claim breaks the link.
    if (lastPlanet && SENTENCE_BREAK.test(text.slice(lastPlanet.end, token.index))) {
      lastPlanet = null;
    }

    if (token.kind === "planet") {
      lastPlanet = token;
      continue;
    }

    if (token.kind === "sign" && lastPlanet?.planet) {
      if (token.index - lastPlanet.end <= CLAIM_WINDOW) {
        const actual = signOf.get(lastPlanet.planet);
        if (actual && token.sign !== actual) {
          violations.push({
            kind: "planet_sign",
            detail:
              `"${planetNameTr[lastPlanet.planet]} … ${signNameTr[token.sign!]}" yazılmış, ` +
              `doğrusu ${signNameTr[actual]}`,
          });
        }
      }
      continue;
    }

    if (token.kind === "house" && lastPlanet?.planet) {
      if (token.index - lastPlanet.end <= CLAIM_WINDOW) {
        const actual = houseOf.get(lastPlanet.planet);
        if (actual && actual > 0 && token.house !== actual) {
          violations.push({
            kind: "planet_house",
            detail:
              `"${planetNameTr[lastPlanet.planet]} … ${token.house}. ev" yazılmış, ` +
              `doğrusu ${actual}. ev`,
          });
        }
      }
      // Houses in a chart without a birth time are meaningless.
      if (!facts.hasBirthTime) {
        violations.push({
          kind: "house_without_time",
          detail: `Doğum saati bilinmiyorken "${token.house}. ev" ifadesi kullanılmış`,
        });
      }
      continue;
    }

    if (token.kind === "aspect") {
      // Two planets close in front of an aspect word is an aspect claim.
      const nearby = tokens
        .slice(Math.max(0, i - 6), i)
        .filter((t) => t.kind === "planet" && token.index - t.end <= ASPECT_WINDOW);
      if (nearby.length >= 2) {
        const a = nearby[nearby.length - 2].planet!;
        const b = nearby[nearby.length - 1].planet!;
        if (a !== b) {
          if (!aspectPairSet.has(`${a}|${b}`)) {
            violations.push({
              kind: "invented_aspect",
              detail: `${planetNameTr[a]} – ${planetNameTr[b]} arasında böyle bir açı yok`,
            });
          } else if (!aspectSet.has(`${a}|${b}|${token.aspect}`)) {
            const real = facts.aspects.find(
              (x) => (x.a === a && x.b === b) || (x.a === b && x.b === a),
            );
            violations.push({
              kind: "wrong_aspect",
              detail:
                `${planetNameTr[a]} – ${planetNameTr[b]} açısı ` +
                `${aspectNameTr[token.aspect!].toLowerCase()} diye yazılmış, ` +
                `doğrusu ${real ? real.kindTr.toLowerCase() : "yok"}`,
            });
          }
        }
      }
    }
  }

  if (!facts.hasBirthTime) {
    if (/yükselen|tepe noktası|\bMC\b|\bAS\b/iu.test(text)) {
      violations.push({
        kind: "angles_without_time",
        detail: "Doğum saati bilinmiyorken yükselen veya MC'den söz edilmiş",
      });
    }
  }

  return violations;
}

// Content the report must never contain, regardless of the chart.
//
// The first group protects the customer: an astrology report is not a
// diagnosis, a legal opinion or investment advice, and selling it as one is
// both dishonest and a liability. The second keeps dated, falsifiable
// predictions out — "you will be promoted in March" is the kind of promise that
// makes the whole product worthless when it does not happen. The third stops
// the machinery leaking into the copy.
const FORBIDDEN: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern: /\b(teşhis|tedavi|hastalığın|ilaç kullan|doktora git|ameliyat|depresyondasın|terapiyi bırak)/iu,
    label: "tıbbi iddia",
  },
  {
    pattern: /\b(hisse al|kripto|yatırım yap|borsaya gir|kredi çek|para kazanacaksın)/iu,
    label: "finansal tavsiye",
  },
  {
    pattern: /\b(kesinlikle olacak|mutlaka gerçekleşecek|başına gelecek|kaçınılmaz olarak yaşayacaksın)/iu,
    label: "kesin kehanet",
  },
  {
    pattern: /\b(yapay zeka|chatgpt|openai|anthropic|prompt|json)\b/iu,
    label: "sistem sızıntısı",
  },
  {
    pattern: /\b(20[2-9]\d)\s*(yılında|yılının|de|da)\b.{0,40}\b(olacak|yaşayacaksın|gerçekleşecek)/iu,
    label: "tarihli kehanet",
  },
];

export function checkForbiddenContent(text: string): Violation[] {
  return FORBIDDEN.filter(({ pattern }) => pattern.test(text)).map(({ label }) => ({
    kind: "forbidden",
    detail: label,
  }));
}
