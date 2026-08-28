import { normalizeDegrees, PLANET_KEYS, type PlanetKey } from "./ephemeris";
import { zodiacSigns } from "@/lib/domain/astrova";
import type { AspectKind, NatalChart } from "./natal";

// İki haritanın karşılaştırması (sinastri).
//
// Doğum haritasındaki ayrım burada da aynen geçerli: konumlar ölçülüyor,
// yorum yazılıyor. Bu dosya yalnızca ölçüm tarafı. İki kişinin gezegenleri
// arasındaki açılar, birinin gezegenlerinin diğerinin evlerine düşüşü ve
// bunlardan çıkan mekanik bir puan — hiçbiri yorum içermiyor, hepsi
// tekrarlanabilir aritmetik.
//
// Natal açılardan tek farkı çiftlerin sıralı olması: "Ayşe'nin Venüs'ü –
// Mehmet'in Mars'ı" ile tersi aynı açı değil, aynı ilişkinin iki farklı
// yüzü. Bu yüzden 10x10 = 100 çift taranıyor, natal'daki gibi üçgenin
// yarısı değil.

export type SynastryAspectKind = AspectKind;

// Sinastride orblar natal'dan dar tutuluyor. 100 çiftte natal orbları
// kullanmak otuza yakın açı üretir ve otuz açının hepsi "belirgin" olduğunda
// hiçbiri belirgin değildir; rapor da bir liste okumasına dönüşür.
const ASPECTS: ReadonlyArray<{ kind: AspectKind; angle: number; orb: number }> = [
  { kind: "conjunction", angle: 0, orb: 7 },
  { kind: "opposition", angle: 180, orb: 7 },
  { kind: "trine", angle: 120, orb: 6 },
  { kind: "square", angle: 90, orb: 6 },
  { kind: "sextile", angle: 60, orb: 3 },
];

// Bir gezegenin ilişkideki ağırlığı. Uranüs–Neptün–Plüton kuşak
// gezegenleridir: iki kişi yaşıtsa aralarında kaçınılmaz olarak açı yapar ve
// bu açı ilişki hakkında neredeyse hiçbir şey söylemez. Aynı listeye Ay ile
// aynı ağırlıkta girmeleri, puanı yaş farkının ölçüsüne çevirirdi.
const RELATIONSHIP_WEIGHT: Record<PlanetKey, number> = {
  sun: 3,
  moon: 3,
  venus: 3,
  mars: 3,
  mercury: 2,
  jupiter: 2,
  saturn: 2,
  uranus: 1,
  neptune: 1,
  pluto: 1,
};

// Açının işareti. Kavuşum ve karşıtlık bilerek tam kutuplu değil: kavuşum
// birleştirir ama neyi birleştirdiğine bağlıdır, karşıtlık hem çeker hem
// yorar. Üçgen ve altmışlık kolaylık, kare sürtünme.
const POLARITY: Record<AspectKind, number> = {
  trine: 1,
  sextile: 0.6,
  conjunction: 0.6,
  opposition: -0.5,
  square: -0.8,
};

export type SynastryAspect = {
  /** Birinci kişinin gezegeni. */
  a: PlanetKey;
  /** İkinci kişinin gezegeni. */
  b: PlanetKey;
  kind: AspectKind;
  orb: number;
  /** Ağırlık × sıkılık — raporda hangi açıların anlatılacağını bu sıralar. */
  score: number;
};

export type HouseOverlay = {
  planet: PlanetKey;
  /** Diğer kişinin haritasındaki ev numarası. */
  house: number;
};

export type SynastryChart = {
  aspects: SynastryAspect[];
  /** Birinci kişinin gezegenleri, ikinci kişinin evlerinde. */
  aInB: HouseOverlay[];
  /** İkinci kişinin gezegenleri, birinci kişinin evlerinde. */
  bInA: HouseOverlay[];
  /** Kolaylık üreten açı sayısı. */
  harmony: number;
  /** Sürtünme üreten açı sayısı. */
  tension: number;
  /** 5–95 arası mekanik uyum puanı. Kader değil, açı ağırlıklarının toplamı. */
  score: number;
};

function separation(a: number, b: number) {
  let value = Math.abs(a - b) % 360;
  if (value > 180) value = 360 - value;
  return value;
}

function overlay(chart: NatalChart, other: NatalChart): HouseOverlay[] {
  if (!other.hasBirthTime) return [];
  const firstHouseIndex = zodiacSigns.indexOf(other.ascendant.sign);
  return chart.planets.map((planet) => {
    const signIndex = Math.floor(normalizeDegrees(planet.longitude) / 30) % 12;
    return {
      planet: planet.planet,
      house: ((signIndex - firstHouseIndex + 12) % 12) + 1,
    };
  });
}

export function buildSynastry(a: NatalChart, b: NatalChart): SynastryChart {
  const aspects: SynastryAspect[] = [];

  for (const left of a.planets) {
    for (const right of b.planets) {
      const gap = separation(left.longitude, right.longitude);
      for (const aspect of ASPECTS) {
        const orb = Math.abs(gap - aspect.angle);
        if (orb > aspect.orb) continue;

        // Sıkılık 0–1: orb sıfırken 1, orbun sınırındayken 0. Aynı açı
        // türünün 0.2° ve 6.8° hâli aynı şey değil ve puanda da öyle
        // görünmeli.
        const tightness = 1 - orb / aspect.orb;
        const weight =
          (RELATIONSHIP_WEIGHT[left.planet] + RELATIONSHIP_WEIGHT[right.planet]) / 2;

        aspects.push({
          a: left.planet,
          b: right.planet,
          kind: aspect.kind,
          orb: Number(orb.toFixed(2)),
          score: Number((weight * tightness).toFixed(3)),
        });
        break;
      }
    }
  }

  // Önce ağırlık, eşitlikte sıkılık: rapora girecek açıları bu sıra seçiyor.
  aspects.sort((left, right) => right.score - left.score || left.orb - right.orb);

  let sum = 0;
  let harmony = 0;
  let tension = 0;
  for (const aspect of aspects) {
    const signed = POLARITY[aspect.kind] * aspect.score;
    sum += signed;
    if (signed > 0) harmony += 1;
    if (signed < 0) tension += 1;
  }

  // tanh: toplam ne kadar büyürse büyüsün puan 5–95 arasında kalır. Doğrusal
  // bir eşleme, çok açılı iki haritada 100'ü ya da 0'ı gösterirdi — ikisi de
  // ölçtüğümüz şeyin söyleyemeyeceği kadar kesin.
  const score = Math.round(50 + 45 * Math.tanh(sum / 6));

  return {
    aspects,
    aInB: overlay(a, b),
    bInA: overlay(b, a),
    harmony,
    tension,
    score,
  };
}

/** Raporun anlatacağı açılar: en ağır olanlar, kuşak gezegeni yığılması olmadan. */
export function highlightAspects(chart: SynastryChart, limit = 9): SynastryAspect[] {
  const chosen: SynastryAspect[] = [];
  const pairSeen = new Set<string>();

  for (const aspect of chart.aspects) {
    if (chosen.length >= limit) break;
    // Aynı gezegen çifti iki kez anlatılmasın; sıralama zaten en sıkısını
    // önce getiriyor.
    const key = `${aspect.a}|${aspect.b}`;
    if (pairSeen.has(key)) continue;
    pairSeen.add(key);
    chosen.push(aspect);
  }

  return chosen;
}

/** Tüm gezegen anahtarları, sabit sırada — olgu sayfası ve doğrulayıcı için. */
export const SYNASTRY_PLANETS: readonly PlanetKey[] = PLANET_KEYS;
