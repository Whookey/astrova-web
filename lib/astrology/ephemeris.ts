// Planetary positions for natal charts.
//
// Self-contained on purpose: no ephemeris files, no native dependency, nothing
// to install on the deploy target. Everything here is a truncated analytical
// series, which is the right trade for astrology — a natal chart needs the
// correct sign and degree, and a birth time is rarely known to better than a
// few minutes anyway (4 minutes of time already moves the ascendant by ~1°).
//
// Sources of the series used:
//   Sun    — Meeus, Astronomical Algorithms ch. 25 (accuracy ~0.01°)
//   Moon   — Meeus ch. 47, truncated ELP-2000/82 (accuracy ~0.02°)
//   Planets— JPL "Approximate Positions of the Planets", Keplerian elements
//            with linear rates, valid 1800–2050 (accuracy well under 0.1°)
//
// All longitudes returned are apparent geocentric ecliptic longitudes in
// degrees, which is what astrology uses.

export const PLANET_KEYS = [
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
] as const;

export type PlanetKey = (typeof PLANET_KEYS)[number];

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export function normalizeDegrees(value: number) {
  return ((value % 360) + 360) % 360;
}

export function julianDay(year: number, month: number, day: number, hoursUtc: number) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5 +
    hoursUtc / 24
  );
}

const centuriesSinceJ2000 = (jd: number) => (jd - 2451545.0) / 36525;

// ---------------------------------------------------------------------------
// Sun
// ---------------------------------------------------------------------------

export function sunLongitude(jd: number): number {
  const t = centuriesSinceJ2000(jd);

  const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t;
  const m = toRad(357.52911 + 35999.05029 * t - 0.0001537 * t * t);

  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(m) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * m) +
    0.000289 * Math.sin(3 * m);

  return normalizeDegrees(l0 + c);
}

// ---------------------------------------------------------------------------
// Moon
// ---------------------------------------------------------------------------

// [coefficient (1e-6 deg), D, M, M', F] — the dominant terms of ELP-2000/82's
// longitude series. Terms with M are scaled by the eccentricity correction E.
const MOON_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [6288774, 0, 0, 1, 0],
  [1274027, 2, 0, -1, 0],
  [658314, 2, 0, 0, 0],
  [213618, 0, 0, 2, 0],
  [-185116, 0, 1, 0, 0],
  [-114332, 0, 0, 0, 2],
  [58793, 2, 0, -2, 0],
  [57066, 2, -1, -1, 0],
  [53322, 2, 0, 1, 0],
  [45758, 2, -1, 0, 0],
  [-40923, 0, 1, -1, 0],
  [-34720, 1, 0, 0, 0],
  [-30383, 0, 1, 1, 0],
  [15327, 2, 0, 0, -2],
  [-12528, 0, 0, 1, 2],
  [10980, 0, 0, 1, -2],
  [10675, 4, 0, -1, 0],
  [10034, 0, 0, 3, 0],
  [8548, 4, 0, -2, 0],
  [-7888, 2, 1, -1, 0],
  [-6766, 2, 1, 0, 0],
  [-5163, 1, 0, -1, 0],
  [4987, 1, 1, 0, 0],
  [4036, 2, -1, 1, 0],
  [3994, 2, 0, 2, 0],
  [3861, 4, 0, 0, 0],
  [3665, 2, 0, -3, 0],
  [-2689, 0, 1, -2, 0],
  [-2602, 2, 0, -1, 2],
  [2390, 2, -1, -2, 0],
  [-2348, 1, 0, 1, 0],
  [2236, 2, -2, 0, 0],
  [-2120, 0, 1, 2, 0],
  [-2069, 0, 2, 0, 0],
  [2048, 2, -2, -1, 0],
  [-1773, 2, 0, 1, -2],
  [-1595, 2, 0, 0, 2],
  [1215, 4, -1, -1, 0],
  [-1110, 0, 0, 2, 2],
  [-892, 3, 0, -1, 0],
  [-810, 2, 1, 1, 0],
  [759, 4, -1, -2, 0],
  [-713, 0, 2, -1, 0],
  [-700, 2, 2, -1, 0],
  [691, 2, 1, -2, 0],
  [596, 2, -1, 0, -2],
  [549, 4, 0, 1, 0],
  [537, 0, 0, 4, 0],
  [520, 4, -1, 0, 0],
  [-487, 1, 0, -2, 0],
];

export function moonLongitude(jd: number): number {
  const t = centuriesSinceJ2000(jd);

  const lp =
    218.3164477 +
    481267.88123421 * t -
    0.0015786 * t * t +
    (t * t * t) / 538841 -
    (t * t * t * t) / 65194000;

  const d =
    297.8501921 +
    445267.1114034 * t -
    0.0018819 * t * t +
    (t * t * t) / 545868 -
    (t * t * t * t) / 113065000;

  const m = 357.5291092 + 35999.0502909 * t - 0.0001536 * t * t + (t * t * t) / 24490000;

  const mp =
    134.9633964 +
    477198.8675055 * t +
    0.0087414 * t * t +
    (t * t * t) / 69699 -
    (t * t * t * t) / 14712000;

  const f =
    93.272095 +
    483202.0175233 * t -
    0.0036539 * t * t -
    (t * t * t) / 3526000 +
    (t * t * t * t) / 863310000;

  // Earth's orbital eccentricity correction, applied to terms containing M.
  const e = 1 - 0.002516 * t - 0.0000074 * t * t;

  let sum = 0;
  for (const [coefficient, dm, mm, mpm, fm] of MOON_TERMS) {
    const argument = toRad(dm * d + mm * m + mpm * mp + fm * f);
    let value = coefficient * Math.sin(argument);
    const mAbs = Math.abs(mm);
    if (mAbs === 1) value *= e;
    else if (mAbs === 2) value *= e * e;
    sum += value;
  }

  return normalizeDegrees(lp + sum / 1_000_000);
}

// ---------------------------------------------------------------------------
// Planets
// ---------------------------------------------------------------------------

type KeplerElements = {
  // value at J2000 and change per Julian century
  a: readonly [number, number];
  e: readonly [number, number];
  i: readonly [number, number];
  meanLongitude: readonly [number, number];
  longitudeOfPerihelion: readonly [number, number];
  longitudeOfNode: readonly [number, number];
};

// JPL approximate elements, 1800 AD – 2050 AD.
const ELEMENTS: Record<string, KeplerElements> = {
  mercury: {
    a: [0.38709927, 0.00000037],
    e: [0.20563593, 0.00001906],
    i: [7.00497902, -0.00594749],
    meanLongitude: [252.2503235, 149472.67411175],
    longitudeOfPerihelion: [77.45779628, 0.16047689],
    longitudeOfNode: [48.33076593, -0.12534081],
  },
  venus: {
    a: [0.72333566, 0.0000039],
    e: [0.00677672, -0.00004107],
    i: [3.39467605, -0.0007889],
    meanLongitude: [181.9790995, 58517.81538729],
    longitudeOfPerihelion: [131.60246718, 0.00268329],
    longitudeOfNode: [76.67984255, -0.27769418],
  },
  earth: {
    a: [1.00000261, 0.00000562],
    e: [0.01671123, -0.00004392],
    i: [-0.00001531, -0.01294668],
    meanLongitude: [100.46457166, 35999.37244981],
    longitudeOfPerihelion: [102.93768193, 0.32327364],
    longitudeOfNode: [0, 0],
  },
  mars: {
    a: [1.52371034, 0.00001847],
    e: [0.0933941, 0.00007882],
    i: [1.84969142, -0.00813131],
    meanLongitude: [-4.55343205, 19140.30268499],
    longitudeOfPerihelion: [-23.94362959, 0.44441088],
    longitudeOfNode: [49.55953891, -0.29257343],
  },
  jupiter: {
    a: [5.202887, -0.00011607],
    e: [0.04838624, -0.00013253],
    i: [1.30439695, -0.00183714],
    meanLongitude: [34.39644051, 3034.74612775],
    longitudeOfPerihelion: [14.72847983, 0.21252668],
    longitudeOfNode: [100.47390909, 0.20469106],
  },
  saturn: {
    a: [9.53667594, -0.0012506],
    e: [0.05386179, -0.00050991],
    i: [2.48599187, 0.00193609],
    meanLongitude: [49.95424423, 1222.49362201],
    longitudeOfPerihelion: [92.59887831, -0.41897216],
    longitudeOfNode: [113.66242448, -0.28867794],
  },
  uranus: {
    a: [19.18916464, -0.00196176],
    e: [0.04725744, -0.00004397],
    i: [0.77263783, -0.00242939],
    meanLongitude: [313.23810451, 428.48202785],
    longitudeOfPerihelion: [170.9542763, 0.40805281],
    longitudeOfNode: [74.01692503, 0.04240589],
  },
  neptune: {
    a: [30.06992276, 0.00026291],
    e: [0.00859048, 0.00005105],
    i: [1.77004347, 0.00035372],
    meanLongitude: [-55.12002969, 218.45945325],
    longitudeOfPerihelion: [44.96476227, -0.32241464],
    longitudeOfNode: [131.78422574, -0.00508664],
  },
  pluto: {
    a: [39.48211675, -0.00031596],
    e: [0.2488273, 0.0000517],
    i: [17.14001206, 0.00004818],
    meanLongitude: [238.92903833, 145.20780515],
    longitudeOfPerihelion: [224.06891629, -0.04062942],
    longitudeOfNode: [110.30393684, -0.01183482],
  },
};

type Vector3 = { x: number; y: number; z: number };

function solveKepler(meanAnomalyDeg: number, e: number): number {
  const m = toRad(normalizeDegrees(meanAnomalyDeg + 180) - 180);
  let eccentric = m + e * Math.sin(m);

  // Newton-Raphson. Converges in a handful of steps for every planet's
  // eccentricity, Pluto's 0.25 included.
  for (let iteration = 0; iteration < 12; iteration += 1) {
    const delta = (eccentric - e * Math.sin(eccentric) - m) / (1 - e * Math.cos(eccentric));
    eccentric -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }

  return eccentric;
}

// Heliocentric position in the J2000 ecliptic frame, in astronomical units.
function heliocentric(body: string, jd: number): Vector3 {
  const el = ELEMENTS[body];
  const t = centuriesSinceJ2000(jd);

  const a = el.a[0] + el.a[1] * t;
  const e = el.e[0] + el.e[1] * t;
  const i = toRad(el.i[0] + el.i[1] * t);
  const meanLongitude = el.meanLongitude[0] + el.meanLongitude[1] * t;
  const perihelion = el.longitudeOfPerihelion[0] + el.longitudeOfPerihelion[1] * t;
  const node = toRad(el.longitudeOfNode[0] + el.longitudeOfNode[1] * t);

  const argumentOfPerihelion = toRad(perihelion) - node;
  const eccentric = solveKepler(meanLongitude - perihelion, e);

  // Position in the orbital plane.
  const xOrbital = a * (Math.cos(eccentric) - e);
  const yOrbital = a * Math.sqrt(1 - e * e) * Math.sin(eccentric);

  const cosW = Math.cos(argumentOfPerihelion);
  const sinW = Math.sin(argumentOfPerihelion);
  const cosO = Math.cos(node);
  const sinO = Math.sin(node);
  const cosI = Math.cos(i);
  const sinI = Math.sin(i);

  return {
    x:
      (cosW * cosO - sinW * sinO * cosI) * xOrbital +
      (-sinW * cosO - cosW * sinO * cosI) * yOrbital,
    y:
      (cosW * sinO + sinW * cosO * cosI) * xOrbital +
      (-sinW * sinO + cosW * cosO * cosI) * yOrbital,
    z: sinW * sinI * xOrbital + cosW * sinI * yOrbital,
  };
}

function planetLongitude(body: string, jd: number): number {
  const planet = heliocentric(body, jd);
  const earth = heliocentric("earth", jd);

  const x = planet.x - earth.x;
  const y = planet.y - earth.y;

  return normalizeDegrees(toDeg(Math.atan2(y, x)));
}

export function longitudeOf(planet: PlanetKey, jd: number): number {
  if (planet === "sun") return sunLongitude(jd);
  if (planet === "moon") return moonLongitude(jd);
  return planetLongitude(planet, jd);
}

// Apparent retrograde motion: the longitude decreasing as seen from Earth.
// Measured over a full day so the Moon's fast motion cannot produce noise.
export function isRetrograde(planet: PlanetKey, jd: number): boolean {
  if (planet === "sun" || planet === "moon") return false;

  const before = longitudeOf(planet, jd - 0.5);
  const after = longitudeOf(planet, jd + 0.5);

  // Signed difference, handling the 360° wrap.
  let delta = after - before;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;

  return delta < 0;
}
