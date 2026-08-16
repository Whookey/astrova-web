import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { getTurkeyUtcOffsetHours } from "./ascendant";
import {
  isRetrograde,
  julianDay,
  longitudeOf,
  normalizeDegrees,
  PLANET_KEYS,
  type PlanetKey,
} from "./ephemeris";

// Assembles a full natal chart from the ephemeris.
//
// House system is Whole Sign: the ascendant's sign is the whole of house 1, the
// next sign the whole of house 2, and so on. This is a deliberate choice over
// Placidus — Whole Sign is exactly correct by construction and is what
// traditional astrology uses, whereas a subtly wrong Placidus implementation
// would be worse than no house division at all. The MC is still computed
// properly and shown, because it is the chart's second most-read angle.

const OBLIQUITY_DEG = 23.4397;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export const planetNameTr: Record<PlanetKey, string> = {
  sun: "Güneş",
  moon: "Ay",
  mercury: "Merkür",
  venus: "Venüs",
  mars: "Mars",
  jupiter: "Jüpiter",
  saturn: "Satürn",
  uranus: "Uranüs",
  neptune: "Neptün",
  pluto: "Plüton",
};

export const planetSymbol: Record<PlanetKey, string> = {
  sun: "☉",
  moon: "☽",
  mercury: "☿",
  venus: "♀",
  mars: "♂",
  jupiter: "♃",
  saturn: "♄",
  uranus: "♅",
  neptune: "♆",
  pluto: "♇",
};

// What each body governs, in one line — used by the free interpretation.
export const planetMeaningTr: Record<PlanetKey, string> = {
  sun: "kimlik ve yaşam yönü",
  moon: "duygular ve içsel ihtiyaçlar",
  mercury: "düşünme ve iletişim biçimi",
  venus: "sevme, beğeni ve değerler",
  mars: "hareket, istek ve öfke",
  jupiter: "büyüme, inanç ve şans",
  saturn: "sorumluluk, sınır ve olgunlaşma",
  uranus: "değişim ve özgürlük ihtiyacı",
  neptune: "hayal, sezgi ve belirsizlik",
  pluto: "dönüşüm ve derin güç",
};

export type AspectKind = "conjunction" | "sextile" | "square" | "trine" | "opposition";

export const aspectNameTr: Record<AspectKind, string> = {
  conjunction: "Kavuşum",
  sextile: "Altmışlık",
  square: "Kare",
  trine: "Üçgen",
  opposition: "Karşıt",
};

const ASPECTS: ReadonlyArray<{ kind: AspectKind; angle: number; orb: number }> = [
  { kind: "conjunction", angle: 0, orb: 8 },
  { kind: "sextile", angle: 60, orb: 4 },
  { kind: "square", angle: 90, orb: 7 },
  { kind: "trine", angle: 120, orb: 7 },
  { kind: "opposition", angle: 180, orb: 8 },
];

export type PlanetPosition = {
  planet: PlanetKey;
  longitude: number;
  sign: ZodiacSign;
  degreeInSign: number;
  house: number;
  retrograde: boolean;
};

export type Aspect = {
  a: PlanetKey;
  b: PlanetKey;
  kind: AspectKind;
  orb: number;
};

export type NatalChart = {
  julianDay: number;
  utcOffsetHours: number;
  ascendant: { longitude: number; sign: ZodiacSign; degreeInSign: number; nearCusp: boolean };
  midheaven: { longitude: number; sign: ZodiacSign; degreeInSign: number };
  planets: PlanetPosition[];
  aspects: Aspect[];
  // Element and modality balance across the ten bodies — the quickest read on a
  // chart and the part users find most immediately meaningful.
  elementCounts: Record<"fire" | "earth" | "air" | "water", number>;
  modalityCounts: Record<"cardinal" | "fixed" | "mutable", number>;
  hasBirthTime: boolean;
};

export type NatalInput = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  latitude: number;
  longitude: number;
  utcOffsetHours?: number;
  // When the birth time is unknown the chart is still useful for planets in
  // signs, but the ascendant, MC and houses are meaningless and get suppressed.
  hasBirthTime?: boolean;
};

function signOf(longitude: number): { sign: ZodiacSign; degreeInSign: number } {
  const normalized = normalizeDegrees(longitude);
  const index = Math.floor(normalized / 30) % 12;
  return { sign: zodiacSigns[index], degreeInSign: normalized - index * 30 };
}

function greenwichSiderealDegrees(jd: number) {
  const t = (jd - 2451545.0) / 36525;
  return normalizeDegrees(
    280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * t * t -
      (t * t * t) / 38710000,
  );
}

const ELEMENT_BY_INDEX = ["fire", "earth", "air", "water"] as const;
const MODALITY_BY_INDEX = ["cardinal", "fixed", "mutable"] as const;

export function buildNatalChart(input: NatalInput): NatalChart {
  const hasBirthTime = input.hasBirthTime ?? true;

  const utcOffsetHours =
    input.utcOffsetHours ??
    getTurkeyUtcOffsetHours(input.year, input.month, input.day, input.hour, input.minute);

  // With no birth time, noon keeps the Moon's error to roughly ±6°, which is
  // the smallest worst case available for a whole day.
  const localHours = hasBirthTime ? input.hour + input.minute / 60 : 12;
  const jd = julianDay(input.year, input.month, input.day, localHours - utcOffsetHours);

  const lst = normalizeDegrees(greenwichSiderealDegrees(jd) + input.longitude);
  const ramc = toRad(lst);
  const eps = toRad(OBLIQUITY_DEG);
  const phi = toRad(input.latitude);

  const ascendantLongitude = normalizeDegrees(
    toDeg(
      Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))),
    ),
  );

  const midheavenLongitude = normalizeDegrees(
    toDeg(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps))),
  );

  const ascendantSign = signOf(ascendantLongitude);
  const midheavenSign = signOf(midheavenLongitude);
  const firstHouseSignIndex = zodiacSigns.indexOf(ascendantSign.sign);

  const elementCounts = { fire: 0, earth: 0, air: 0, water: 0 };
  const modalityCounts = { cardinal: 0, fixed: 0, mutable: 0 };

  const planets: PlanetPosition[] = PLANET_KEYS.map((planet) => {
    const longitude = longitudeOf(planet, jd);
    const { sign, degreeInSign } = signOf(longitude);
    const signIndex = zodiacSigns.indexOf(sign);

    elementCounts[ELEMENT_BY_INDEX[signIndex % 4]] += 1;
    modalityCounts[MODALITY_BY_INDEX[signIndex % 3]] += 1;

    return {
      planet,
      longitude,
      sign,
      degreeInSign,
      // Whole Sign: house number follows the sign's distance from the rising sign.
      house: hasBirthTime ? ((signIndex - firstHouseSignIndex + 12) % 12) + 1 : 0,
      retrograde: isRetrograde(planet, jd),
    };
  });

  const aspects: Aspect[] = [];
  for (let i = 0; i < planets.length; i += 1) {
    for (let j = i + 1; j < planets.length; j += 1) {
      let separation = Math.abs(planets[i].longitude - planets[j].longitude) % 360;
      if (separation > 180) separation = 360 - separation;

      for (const aspect of ASPECTS) {
        const orb = Math.abs(separation - aspect.angle);
        if (orb <= aspect.orb) {
          aspects.push({ a: planets[i].planet, b: planets[j].planet, kind: aspect.kind, orb });
          break;
        }
      }
    }
  }

  // Tightest aspects first — those are the ones that actually describe a chart.
  aspects.sort((left, right) => left.orb - right.orb);

  return {
    julianDay: jd,
    utcOffsetHours,
    ascendant: {
      longitude: ascendantLongitude,
      sign: ascendantSign.sign,
      degreeInSign: ascendantSign.degreeInSign,
      nearCusp: ascendantSign.degreeInSign < 1.5 || ascendantSign.degreeInSign > 28.5,
    },
    midheaven: {
      longitude: midheavenLongitude,
      sign: midheavenSign.sign,
      degreeInSign: midheavenSign.degreeInSign,
    },
    planets,
    aspects,
    elementCounts,
    modalityCounts,
    hasBirthTime,
  };
}

export function formatDegree(degreeInSign: number) {
  const whole = Math.floor(degreeInSign);
  const minutes = Math.round((degreeInSign - whole) * 60);
  if (minutes === 60) return `${whole + 1}°00'`;
  return `${whole}°${String(minutes).padStart(2, "0")}'`;
}

export const houseMeaningTr: Record<number, string> = {
  1: "kimlik ve dış görünüş",
  2: "para, sahip olunanlar ve öz değer",
  3: "iletişim, kardeşler ve yakın çevre",
  4: "ev, aile ve kökler",
  5: "yaratıcılık, aşk ve çocuklar",
  6: "iş rutini, sağlık ve düzen",
  7: "ortaklıklar ve ilişkiler",
  8: "dönüşüm, ortak kaynaklar ve derinlik",
  9: "inanç, yükseköğrenim ve yolculuk",
  10: "kariyer ve toplumsal görünürlük",
  11: "arkadaşlıklar, topluluk ve hedefler",
  12: "bilinçdışı, geri çekilme ve arınma",
};
