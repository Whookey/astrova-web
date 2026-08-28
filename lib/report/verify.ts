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
// How far around a planet's name to look for an asserted dynamic between it and
// the section's subject.
const RELATION_WINDOW = 60;
// How far after "yükselen" a sign has to sit to count as placing it there.
const ANGLE_CLAIM_WINDOW = 30;
const SIGN_NAMES = new RegExp(Object.values(signNameTr).join("|"), "iu");

// Wording that asserts one planet acting on another. A paraphrased aspect can
// avoid the aspect's name but not this — describing a relationship is the whole
// point of mentioning the second planet. Kept to verbs and nouns of interaction
// so that mere contrast ("Güneş'in iradesi, Ay'ın duyarlılığı") does not match.
//
// "baskı" burada bilerek "baskın"ı dışlıyor. Element dengesi bölümünün metnini
// isteyen şey bizim kendi promptumuz ("baskın olan ne sağlıyor") ve "ateş
// baskın" cümlesi bu kalıba takıldığında, aynı cümlede geçen iki gezegen
// aralarında açı yok diye uydurma sayılıyordu: rapor reddediliyor, model
// çağrısı boşa gidiyor ve ödemesini yapmış müşteri bir sonraki süpürgeyi
// bekliyordu. Gerçek baskı sözcükleri ("baskısı", "baskılıyor") hâlâ eşleşir.
const DYNAMIC_RELATION =
  /gerilim|zıtlaş|çatış|karşıtlık|sürtüşme|çeliş|bask[ıi](?!n)|zorla|destekle|güçlendir|kolaylaştır|besle|akış|uyum|ahenk|kavuş|birleşim|teması|bağ kur|açı(?:sı|sını|yla)?\b/iu;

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
 *
 * Kesme işaretsiz kuyruk üç harfle sınırlı, kesmeliyse altı. Sebebi ölçüldü:
 * altı harfe kadar serbest bırakıldığında "Ay" kalıbı "Ayrıca" ve "Ayşe" gibi
 * kelimelerin içinde eşleşiyor ve doğrulayıcı olmayan bir gezegen iddiası
 * uyduruyor — sonucu, kusursuz bir raporun reddedilip parasını ödemiş
 * müşterinin bir süpürge daha beklemesi. Gerçek bir ek zaten kesmeyle
 * yazılıyor ("Ay'ın", "Ay'ı"), o dal geniş kaldı.
 */
export function properNounPattern(name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(?<![\\p{L}])${escaped}(?:['’]\\p{L}{0,6}|\\p{L}{0,3})?(?![\\p{L}])`,
    "gu",
  );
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
    // Only an actual claim is a violation. Saying that the ascendant cannot be
    // known without a birth time is the honest thing to write, and banning the
    // word outright rejected reports for being candid — what must not appear is
    // a sign attached to it.
    const angleWord = /yükselen|tepe noktası|\bMC\b|\bAS\b/giu;
    for (let m = angleWord.exec(text); m; m = angleWord.exec(text)) {
      const around = text.slice(m.index, m.index + m[0].length + ANGLE_CLAIM_WINDOW);
      if (SIGN_NAMES.test(around)) {
        violations.push({
          kind: "angles_without_time",
          detail:
            "Doğum saati bilinmiyorken yükselen veya MC bir burca yerleştirilmiş " +
            `("${around.slice(0, 60).trim()}…")`,
        });
        break;
      }
    }
  }

  return violations;
}

/**
 * Relational claims made without naming an aspect.
 *
 * The report is forbidden from naming aspect types, because the type is a fact
 * we compute and print in the heading — asking the model for it only creates an
 * opportunity to get it wrong. But that pushes the claim into paraphrase
 * ("Uranüs ile yaşanan zıtlaşma"), and the aspect-word check above cannot see
 * those at all. Without this the ban would have moved invention out of view
 * rather than preventing it.
 *
 * Inside a planet section the subject is known, so the check is exact: every
 * other planet named there must actually be connected to the subject. A shared
 * sign or house counts as a real connection — planets in a stellium legitimately
 * get discussed together without forming an aspect.
 */
export function verifyPlanetSection(
  text: string,
  subject: PlanetKey,
  facts: ChartFacts,
): Violation[] {
  const related = new Set<PlanetKey>();
  for (const a of facts.aspects) {
    if (a.a === subject) related.add(a.b);
    if (a.b === subject) related.add(a.a);
  }

  const self = facts.planets.find((p) => p.planet === subject);
  if (self) {
    for (const p of facts.planets) {
      if (p.planet === subject) continue;
      if (p.sign === self.sign) related.add(p.planet);
      if (facts.hasBirthTime && p.house > 0 && p.house === self.house) related.add(p.planet);
    }
  }

  const violations: Violation[] = [];
  const seen = new Set<PlanetKey>();

  for (const token of tokenize(text)) {
    if (token.kind !== "planet" || !token.planet) continue;
    if (token.planet === subject || seen.has(token.planet)) continue;
    seen.add(token.planet);

    // Naming another planet is not itself an aspect claim — contrasting the Sun
    // with the Moon is ordinary synthesis, and rejecting it would fail honest
    // reports. What must be backed by a real connection is an asserted dynamic
    // between them, which is exactly what a paraphrased aspect looks like.
    const around = text.slice(
      Math.max(0, token.index - RELATION_WINDOW),
      token.end + RELATION_WINDOW,
    );
    if (!DYNAMIC_RELATION.test(around)) continue;

    if (!related.has(token.planet)) {
      violations.push({
        kind: "unrelated_planet",
        detail:
          `${planetNameTr[subject]} bölümünde ${planetNameTr[token.planet]} anlatılmış, ` +
          `ama ikisi arasında açı yok ve aynı burç/evde değiller ` +
          `("${around.replace(/\s+/g, " ").trim()}")`,
      });
    }
  }

  return violations;
}

/**
 * The same rule for prose with no single subject — the opening, the balance
 * paragraph and the closing bullets.
 *
 * Those sections name several planets at once, so there is no subject to
 * measure against. Instead each pair named inside one sentence is checked, and
 * only when a dynamic is asserted between them. Without this the section check
 * would guard ten paragraphs and leave the first one, the paragraph the buyer
 * reads first, unguarded.
 */
export function verifyLooseProse(text: string, facts: ChartFacts): Violation[] {
  const relatedPairs = new Set<string>();
  for (const a of facts.aspects) {
    relatedPairs.add(`${a.a}|${a.b}`);
    relatedPairs.add(`${a.b}|${a.a}`);
  }
  for (const p of facts.planets) {
    for (const q of facts.planets) {
      if (p.planet === q.planet) continue;
      const sameSign = p.sign === q.sign;
      const sameHouse = facts.hasBirthTime && p.house > 0 && p.house === q.house;
      if (sameSign || sameHouse) relatedPairs.add(`${p.planet}|${q.planet}`);
    }
  }

  const violations: Violation[] = [];
  const reported = new Set<string>();

  for (const sentence of text.split(/(?<=[.!?\n])/)) {
    const planets = tokenize(sentence).filter((t) => t.kind === "planet" && t.planet);

    for (let i = 1; i < planets.length; i += 1) {
      const a = planets[i - 1];
      const b = planets[i];
      if (!a.planet || !b.planet || a.planet === b.planet) continue;

      const between = sentence.slice(a.end, b.index);
      const after = sentence.slice(b.end, b.end + RELATION_WINDOW);
      if (!DYNAMIC_RELATION.test(between) && !DYNAMIC_RELATION.test(after)) continue;

      const key = `${a.planet}|${b.planet}`;
      if (relatedPairs.has(key) || reported.has(key)) continue;
      reported.add(key);

      violations.push({
        kind: "unrelated_planet",
        detail:
          `${planetNameTr[a.planet]} ile ${planetNameTr[b.planet]} arasında bir etki ` +
          `anlatılmış, ama ikisi arasında açı yok ve aynı burç/evde değiller ` +
          `("${sentence.replace(/\s+/g, " ").trim().slice(0, 160)}")`,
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
