import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";

// Shared astrological primitives used by the public content engines
// (compatibility pairs, daily horoscopes, guides). Keeping element/modality/
// ruler data in one place means every generated page agrees with every other.

export type Element = "fire" | "earth" | "air" | "water";
export type Modality = "cardinal" | "fixed" | "mutable";

export const elementTr: Record<Element, string> = {
  fire: "Ateş",
  earth: "Toprak",
  air: "Hava",
  water: "Su",
};

export const modalityTr: Record<Modality, string> = {
  cardinal: "Öncü",
  fixed: "Sabit",
  mutable: "Değişken",
};

export const signElement: Record<ZodiacSign, Element> = {
  aries: "fire", leo: "fire", sagittarius: "fire",
  taurus: "earth", virgo: "earth", capricorn: "earth",
  gemini: "air", libra: "air", aquarius: "air",
  cancer: "water", scorpio: "water", pisces: "water",
};

export const signModality: Record<ZodiacSign, Modality> = {
  aries: "cardinal", cancer: "cardinal", libra: "cardinal", capricorn: "cardinal",
  taurus: "fixed", leo: "fixed", scorpio: "fixed", aquarius: "fixed",
  gemini: "mutable", virgo: "mutable", sagittarius: "mutable", pisces: "mutable",
};

export const signRuler: Record<ZodiacSign, string> = {
  aries: "Mars",
  taurus: "Venüs",
  gemini: "Merkür",
  cancer: "Ay",
  leo: "Güneş",
  virgo: "Merkür",
  libra: "Venüs",
  scorpio: "Plüton",
  sagittarius: "Jüpiter",
  capricorn: "Satürn",
  aquarius: "Uranüs",
  pisces: "Neptün",
};

export const signSymbol: Record<ZodiacSign, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋",
  leo: "♌", virgo: "♍", libra: "♎", scorpio: "♏",
  sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
};

export const signNameTr: Record<ZodiacSign, string> = {
  aries: "Koç", taurus: "Boğa", gemini: "İkizler", cancer: "Yengeç",
  leo: "Aslan", virgo: "Başak", libra: "Terazi", scorpio: "Akrep",
  sagittarius: "Yay", capricorn: "Oğlak", aquarius: "Kova", pisces: "Balık",
};

// Date ranges are used in page copy and in the FAQ blocks.
export const signDateRangeTr: Record<ZodiacSign, string> = {
  aries: "21 Mart – 19 Nisan",
  taurus: "20 Nisan – 20 Mayıs",
  gemini: "21 Mayıs – 20 Haziran",
  cancer: "21 Haziran – 22 Temmuz",
  leo: "23 Temmuz – 22 Ağustos",
  virgo: "23 Ağustos – 22 Eylül",
  libra: "23 Eylül – 22 Ekim",
  scorpio: "23 Ekim – 21 Kasım",
  sagittarius: "22 Kasım – 21 Aralık",
  capricorn: "22 Aralık – 19 Ocak",
  aquarius: "20 Ocak – 18 Şubat",
  pisces: "19 Şubat – 20 Mart",
};

export const elementClassName: Record<Element, string> = {
  fire: "element-badge--fire",
  earth: "element-badge--earth",
  air: "element-badge--air",
  water: "element-badge--water",
};

export function isZodiacSign(value: string | undefined | null): value is ZodiacSign {
  return typeof value === "string" && zodiacSigns.includes(value as ZodiacSign);
}

// Deterministic hash → PRNG. Every generated page must render identical text on
// the server and on any later rebuild for the same inputs, so nothing here may
// use Math.random().
export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: number) {
  let state = seed || 1;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length) % items.length];
}
