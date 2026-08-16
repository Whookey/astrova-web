import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";

// Rising-sign (ascendant) calculation.
//
// The ascendant is the zodiac degree on the eastern horizon at the moment and
// place of birth, so it needs date, exact local time, latitude and longitude —
// unlike the sun sign, which only needs the date.
//
// Accuracy notes:
//  - Obliquity is treated as constant (23.4397°). Its drift is ~0.013° per
//    century, far below the precision a birth time this rough can support.
//  - Turkey's UTC offset is historical: EET (+02:00) with EU summer time until
//    8 September 2016, permanent +03:00 after that. getTurkeyUtcOffset models
//    exactly that, which is what matters for anyone born in Turkey.
//  - A birth time that is off by 4 minutes moves the ascendant by about 1°, and
//    signs change every 30°, so times near a cusp should be treated as
//    approximate. The UI says so.

const OBLIQUITY_DEG = 23.4397;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

function normalizeDegrees(value: number) {
  return ((value % 360) + 360) % 360;
}

// Last Sunday of a given month, at the given UTC hour.
function lastSundayUtc(year: number, monthIndex: number, hourUtc: number) {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0));
  const offsetToSunday = lastDay.getUTCDay();
  return Date.UTC(year, monthIndex, lastDay.getUTCDate() - offsetToSunday, hourUtc);
}

export function getTurkeyUtcOffsetHours(year: number, month: number, day: number, hour: number, minute: number) {
  // Permanent UTC+3 from 8 September 2016 onwards.
  const stamp = Date.UTC(year, month - 1, day, hour, minute);
  if (stamp >= Date.UTC(2016, 8, 8)) return 3;

  // Before that: EET (+2), with EU summer time (+3) from the last Sunday of
  // March 01:00 UTC to the last Sunday of October 01:00 UTC.
  const dstStart = lastSundayUtc(year, 2, 1);
  const dstEnd = lastSundayUtc(year, 9, 1);
  return stamp >= dstStart && stamp < dstEnd ? 3 : 2;
}

function julianDay(year: number, month: number, day: number, hoursUtc: number) {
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

// Greenwich mean sidereal time in degrees.
function greenwichSiderealDegrees(jd: number) {
  const t = (jd - 2451545.0) / 36525;
  const gmst =
    280.46061837 +
    360.98564736629 * (jd - 2451545.0) +
    0.000387933 * t * t -
    (t * t * t) / 38710000;
  return normalizeDegrees(gmst);
}

export type AscendantResult = {
  sign: ZodiacSign;
  degreeInSign: number;
  absoluteDegree: number;
  utcOffsetHours: number;
  nearCusp: boolean;
};

export function calculateAscendant(input: {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  latitude: number;
  longitude: number;
  utcOffsetHours?: number;
}): AscendantResult {
  const utcOffsetHours =
    input.utcOffsetHours ??
    getTurkeyUtcOffsetHours(input.year, input.month, input.day, input.hour, input.minute);

  const localHours = input.hour + input.minute / 60;
  const utcHours = localHours - utcOffsetHours;

  const jd = julianDay(input.year, input.month, input.day, utcHours);
  const lst = normalizeDegrees(greenwichSiderealDegrees(jd) + input.longitude);

  const ramc = toRad(lst);
  const eps = toRad(OBLIQUITY_DEG);
  const phi = toRad(input.latitude);

  const ascendant = normalizeDegrees(
    toDeg(
      Math.atan2(
        Math.cos(ramc),
        -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)),
      ),
    ),
  );

  const signIndex = Math.floor(ascendant / 30) % 12;
  const degreeInSign = ascendant - signIndex * 30;

  return {
    sign: zodiacSigns[signIndex],
    degreeInSign,
    absoluteDegree: ascendant,
    utcOffsetHours,
    // Within 1.5° of a sign boundary the result is sensitive to a ~6 minute
    // error in the stated birth time, which is common.
    nearCusp: degreeInSign < 1.5 || degreeInSign > 28.5,
  };
}

export type CityOption = {
  name: string;
  latitude: number;
  longitude: number;
};

// Turkey's most populous provinces plus the cities Turkish users abroad most
// often pick. Latitude matters most for the ascendant; longitude shifts timing.
export const cityOptions: CityOption[] = [
  { name: "İstanbul", latitude: 41.0082, longitude: 28.9784 },
  { name: "Ankara", latitude: 39.9334, longitude: 32.8597 },
  { name: "İzmir", latitude: 38.4237, longitude: 27.1428 },
  { name: "Bursa", latitude: 40.1826, longitude: 29.0665 },
  { name: "Antalya", latitude: 36.8969, longitude: 30.7133 },
  { name: "Adana", latitude: 37.0000, longitude: 35.3213 },
  { name: "Konya", latitude: 37.8746, longitude: 32.4932 },
  { name: "Gaziantep", latitude: 37.0662, longitude: 37.3833 },
  { name: "Şanlıurfa", latitude: 37.1591, longitude: 38.7969 },
  { name: "Mersin", latitude: 36.8121, longitude: 34.6415 },
  { name: "Diyarbakır", latitude: 37.9144, longitude: 40.2306 },
  { name: "Kayseri", latitude: 38.7312, longitude: 35.4787 },
  { name: "Eskişehir", latitude: 39.7767, longitude: 30.5206 },
  { name: "Samsun", latitude: 41.2867, longitude: 36.3300 },
  { name: "Denizli", latitude: 37.7765, longitude: 29.0864 },
  { name: "Trabzon", latitude: 41.0027, longitude: 39.7168 },
  { name: "Erzurum", latitude: 39.9000, longitude: 41.2700 },
  { name: "Malatya", latitude: 38.3552, longitude: 38.3095 },
  { name: "Van", latitude: 38.4891, longitude: 43.4089 },
  { name: "Sakarya", latitude: 40.7569, longitude: 30.3781 },
  { name: "Muğla", latitude: 37.2153, longitude: 28.3636 },
  { name: "Balıkesir", latitude: 39.6484, longitude: 27.8826 },
];
