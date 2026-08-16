import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { getCompatibleSigns } from "@/lib/astrology/compatibility";
import { getZodiacProfile } from "@/lib/content/public-content";
import {
  createRng,
  hashSeed,
  pick,
  signElement,
  signModality,
  signNameTr,
  signRuler,
  type Element,
  type Modality,
} from "./astro-basics";

// Generates a full compatibility read for all 12 × 12 sign pairs.
//
// The curated list in lib/astrology/compatibility.ts only covers three "best
// match" partners per sign, which left the other 108 pairs with nothing to
// show. This engine derives a score and the surrounding copy from element and
// modality relationships — the same logic traditional astrology uses — and
// keeps the curated entries as authoritative overrides where they exist.
//
// Everything is deterministic: the same pair always produces the same text, so
// statically generated pages stay stable between builds.

export type CompatibilitySection = {
  heading: string;
  body: string;
};

export type CompatibilityReport = {
  a: ZodiacSign;
  b: ZodiacSign;
  score: number;
  verdict: string;
  headline: string;
  summary: string;
  sections: CompatibilitySection[];
  strengths: string[];
  frictions: string[];
  advice: string;
  faqs: { question: string; answer: string }[];
};

type ElementPairKind =
  | "same"
  | "fire-air"
  | "earth-water"
  | "fire-earth"
  | "fire-water"
  | "air-earth"
  | "air-water";

function elementPairKind(a: Element, b: Element): ElementPairKind {
  if (a === b) return "same";
  const key = [a, b].sort().join("-");
  if (key === "air-fire") return "fire-air";
  if (key === "earth-water") return "earth-water";
  if (key === "earth-fire") return "fire-earth";
  if (key === "fire-water") return "fire-water";
  if (key === "air-earth") return "air-earth";
  return "air-water";
}

const elementBaseScore: Record<ElementPairKind, number> = {
  same: 88,
  "fire-air": 86,
  "earth-water": 85,
  "fire-earth": 66,
  "fire-water": 62,
  "air-earth": 64,
  "air-water": 65,
};

const elementNarrative: Record<ElementPairKind, string> = {
  same:
    "Aynı elementi paylaşıyorsunuz. Bu, dünyayı benzer bir hızda ve benzer bir dille okuduğunuz anlamına gelir; birbirinizi ikna etmek için uzun cümleler kurmanız gerekmez.",
  "fire-air":
    "Ateş ve hava birbirini büyüten iki elementtir. Hava fikri getirir, ateş onu harekete geçirir. İlişkinin temposu genelde yüksek, sıkılma ihtimali düşüktür.",
  "earth-water":
    "Toprak ve su birbirini besleyen iki elementtir. Su duyguyu, toprak güvenli zemini taşır. Bu eşleşme sessiz ama derin bir bağ kurmakta iyidir.",
  "fire-earth":
    "Ateş hızlanmak, toprak sağlamlaştırmak ister. Bu fark ilişkiyi zorlayabilir de dengeleyebilir de; belirleyici olan, hız farkını kusur değil iş bölümü olarak görüp görmediğinizdir.",
  "fire-water":
    "Ateş dışa, su içe dönüktür. Biri konuşarak, diğeri hissederek çözer. Aranızdaki çekim güçlü olur ama aynı olayı çok farklı yaşadığınızı sık sık fark edersiniz.",
  "air-earth":
    "Hava olasılıkları, toprak sonuçları konuşur. Birlikte iyi plan yaparsınız; zorluk, planın ne zaman bitip uygulamanın ne zaman başlayacağında ortaya çıkar.",
  "air-water":
    "Hava mesafeyle, su yakınlıkla düşünür. Biri olaya isim koymak, diğeri onu hissetmek ister. Bu ilişki, ikinizin de kendi doğal dilinden biraz taviz vermesiyle güzelleşir.",
};

const modalityNarrative: Record<string, string> = {
  "cardinal-cardinal":
    "İkiniz de başlatan tiptesiniz. Yön belirlemekte hızlısınız ama aynı anda ikiniz de direksiyona geçmek isteyince sürtüşme çıkar. Kimin hangi alanda karar vereceğini konuşmak bu ilişkiyi rahatlatır.",
  "fixed-fixed":
    "İkiniz de sabit modalitedesiniz: kararlısınız, sadıksınız ve fikrinizi kolay değiştirmezsiniz. Bu ilişkinin gücü de riski de aynı yerde — bağlılık yüksek, ama tıkanınca kimse geri adım atmak istemez.",
  "mutable-mutable":
    "İkiniz de değişken modalitedesiniz. Uyum sağlamak ikinize de kolay gelir; zorlandığınız yer karar vermek ve verdiğiniz kararda kalmaktır. Küçük de olsa net rutinler işinize yarar.",
  "cardinal-fixed":
    "Biriniz başlatıyor, diğeriniz sürdürüyor. Bu aslında verimli bir iş bölümü: yeni bir şeye girme cesareti ile onu bitirme sabrı bir arada. Gerilim, başlatan taraf çok hızlı yön değiştirdiğinde çıkar.",
  "cardinal-mutable":
    "Biriniz yön veriyor, diğeriniz akışa uyum sağlıyor. Çatışma az çıkar ama uzun vadede uyum sağlayan tarafın kendi isteklerini dile getirmesi gerekir, yoksa denge tek taraflı kurulur.",
  "fixed-mutable":
    "Biriniz istikrarı, diğeriniz esnekliği temsil ediyor. Sabit taraf güvenli zemini kurar, değişken taraf ilişkiyi hareketsiz kalmaktan korur. Sabır iki taraftan da gelirse bu iyi bir denge.",
};

function modalityKey(a: Modality, b: Modality) {
  return [a, b].sort().join("-");
}

const modalityScoreAdjust: Record<string, number> = {
  "cardinal-cardinal": -6,
  "fixed-fixed": -5,
  "mutable-mutable": -3,
  "cardinal-fixed": 3,
  "cardinal-mutable": 4,
  "fixed-mutable": 3,
};

// Seeded Fisher-Yates. A comparator that consults an RNG is an inconsistent
// comparator and its result depends on the engine's sort implementation.
function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function verdictFor(score: number) {
  if (score >= 88) return "Çok yüksek uyum";
  if (score >= 78) return "Yüksek uyum";
  if (score >= 68) return "Dengeli uyum";
  if (score >= 58) return "Çaba isteyen uyum";
  return "Zorlayıcı ama öğretici";
}

const strengthPool: Record<ElementPairKind, string[]> = {
  same: [
    "Aynı şeylere aynı anda heyecanlanmak",
    "Birbirinizin tepkisini önceden tahmin edebilmek",
    "Uzun açıklamalara ihtiyaç duymadan anlaşmak",
    "Ortak bir yaşam temposunda buluşmak",
  ],
  "fire-air": [
    "Fikirden eyleme hızlı geçmek",
    "Sosyal ortamlarda birbirini tamamlamak",
    "Sıkıcı bir rutine kolay kolay düşmemek",
    "Birbirinin cesaretini artırmak",
  ],
  "earth-water": [
    "Duygusal güven alanını birlikte kurmak",
    "Sessizlikten rahatsız olmamak",
    "Uzun vadeli planlarda aynı yöne bakmak",
    "Zor günlerde birbirine tutunabilmek",
  ],
  "fire-earth": [
    "Hız ile sabrı dengelemek",
    "Hayali plana çevirebilmek",
    "Birbirinin eksik yönünü doğal olarak tamamlamak",
    "Somut sonuç üretmekte iyi olmak",
  ],
  "fire-water": [
    "Güçlü ve fark edilir bir çekim",
    "Birbirini derinden etkileyebilmek",
    "Tutkulu ve unutulmaz anlar üretmek",
    "Birbirinin bilmediği bir dünyayı tanıtmak",
  ],
  "air-earth": [
    "İyi düşünülmüş kararlar almak",
    "Birlikte pratik çözümler üretmek",
    "Duygusal fırtınalarda serinkanlı kalmak",
    "Birbirinin bakış açısını genişletmek",
  ],
  "air-water": [
    "Konuşulmayanı fark edebilmek",
    "Yaratıcı ve hayal gücü yüksek bir ortak alan",
    "Birbirine yeni bir hissetme biçimi öğretmek",
    "Esnek ve yargısız bir iletişim kurabilmek",
  ],
};

const frictionPool: Record<ElementPairKind, string[]> = {
  same: [
    "Aynı kör noktayı paylaşmak",
    "İkinizin de aynı anda inatlaşması",
    "Farklı bir bakış açısının odaya hiç girmemesi",
  ],
  "fire-air": [
    "Derinleşmeden bir sonraki heyecana geçmek",
    "Duygusal konuları sürekli ertelemek",
    "Çok başlayıp az bitirmek",
  ],
  "earth-water": [
    "Konfor alanından hiç çıkmamak",
    "Kırgınlıkları konuşmak yerine biriktirmek",
    "Değişimi gereğinden fazla tehdit gibi görmek",
  ],
  "fire-earth": [
    "Hız farkının sabırsızlığa dönüşmesi",
    "Biri risk alırken diğerinin frene basması",
    "Kendiliğindenlik ile plan arasındaki gerilim",
  ],
  "fire-water": [
    "Aynı olaya çok farklı tepki vermek",
    "Birinin doğrudanlığını diğerinin sertlik olarak duyması",
    "Duygusal ihtiyaçların yanlış zamanlanması",
  ],
  "air-earth": [
    "Konuşmanın uygulamaya dönüşmemesi",
    "Birinin fazla mesafeli, diğerinin fazla katı görünmesi",
    "Duygusal ifadenin geri planda kalması",
  ],
  "air-water": [
    "Mantık ile duygunun aynı masada buluşmaması",
    "Birinin mesafeyi güvenlik, diğerinin uzaklaşma sayması",
    "Belirsizliğin ikisini de farklı biçimde yorması",
  ],
};

const adviceByKind: Record<ElementPairKind, string[]> = {
  same: [
    "Farklılığı dışarıdan getirin: ortak alışkanlıklarınızı bozmadan, ikinize de yeni gelen bir şeyi birlikte deneyin.",
    "Benzerliğiniz anlaşmayı kolaylaştırıyor ama gelişimi yavaşlatabiliyor. Birbirinize düzenli olarak zor soru sorun.",
  ],
  "fire-air": [
    "Tempoyu düşürmekten korkmayın. Haftada bir kez hiçbir şey planlamadan geçirdiğiniz zaman, bu ilişkinin en çok ihtiyaç duyduğu şey olabilir.",
    "Başladığınız şeylerden birini sonuna kadar götürün; birlikte bitirmek, birlikte başlamaktan daha bağlayıcıdır.",
  ],
  "earth-water": [
    "Güven alanınız güçlü; asıl risk hareketsizlik. Küçük de olsa yeni bir hedef belirleyin ve tarih koyun.",
    "Söylenmeyeni konuşmayı alışkanlık haline getirin. İkiniz de sezgiyle çok şey anlıyorsunuz ama sezgi bazen yanılır.",
  ],
  "fire-earth": [
    "Hız farkını kişisel almayın. Birinizin 'hemen', diğerinizin 'düzgün' demesi aynı hedefin iki ayrı yarısıdır.",
    "Kararları ikiye ayırın: hızlı alınabilecekler ve birlikte oturup planlanacaklar. Bu tek ayrım çoğu tartışmayı bitirir.",
  ],
  "fire-water": [
    "Tartışma anında ara verin. Biriniz hemen çözmek, diğeriniz önce sakinleşmek istiyor; ikisi de meşru.",
    "Duyguyu tarif etmeyi öğrenin. 'Kızdım' ile 'kırıldım' arasındaki farkı söylemek bu ilişkide çok şey değiştirir.",
  ],
  "air-earth": [
    "Konuşulanı yazın ve bir tarih verin. Fikir aşamasında kalan planlar bu eşleşmenin en sık takıldığı yer.",
    "Duygusal ihtiyaçları da gündeme alın; ikiniz de bu konuyu doğal olarak sona bırakma eğilimindesiniz.",
  ],
  "air-water": [
    "Mesafe isteğini reddedilme sanmayın. Biriniz düşünmek için uzaklaşıyor, diğeriniz yakınlaşarak sakinleşiyor.",
    "Kararları duygusal yoğunluğun düştüğü bir anda alın; ikiniz de o anda çok daha iyi anlaşıyorsunuz.",
  ],
};

function scoreFor(a: ZodiacSign, b: ZodiacSign): number {
  // Curated best-match data wins where it exists — it is hand-written and
  // already surfaced elsewhere in the product, so the two must not disagree.
  const curated = getCompatibleSigns(a).find((entry) => entry.sign === b);
  if (curated) return curated.score;
  const curatedReverse = getCompatibleSigns(b).find((entry) => entry.sign === a);
  if (curatedReverse) return curatedReverse.score;

  if (a === b) return 80;

  const kind = elementPairKind(signElement[a], signElement[b]);
  const base = elementBaseScore[kind];
  const modAdjust = modalityScoreAdjust[modalityKey(signModality[a], signModality[b])] ?? 0;

  // Opposite signs (6 apart) get a bump: classically a strong, polarising match.
  const distance = Math.abs(zodiacSigns.indexOf(a) - zodiacSigns.indexOf(b));
  const opposition = distance === 6 ? 5 : 0;

  // Small deterministic variation so scores don't look machine-flat.
  const rng = createRng(hashSeed(`score:${[a, b].sort().join(":")}`));
  const jitter = Math.floor(rng() * 5) - 2;

  return Math.max(45, Math.min(97, base + modAdjust + opposition + jitter));
}

export function getCompatibilityReport(a: ZodiacSign, b: ZodiacSign): CompatibilityReport {
  const nameA = signNameTr[a];
  const nameB = signNameTr[b];
  const profileA = getZodiacProfile(a);
  const profileB = getZodiacProfile(b);
  const kind = elementPairKind(signElement[a], signElement[b]);
  const modKey = modalityKey(signModality[a], signModality[b]);
  const score = scoreFor(a, b);
  const rng = createRng(hashSeed(`report:${a}:${b}`));

  const curated =
    getCompatibleSigns(a).find((entry) => entry.sign === b) ??
    getCompatibleSigns(b).find((entry) => entry.sign === a);

  const sameSign = a === b;

  const summary = sameSign
    ? `${nameA} ve ${nameA} eşleşmesi, aynanın karşısına geçmek gibidir. Güçlü yanlarınız iki katına çıkar, zorlandığınız yerler de öyle. ${profileA.traitSummary.tr} Bu ilişkide asıl mesele, benzerliği rahatlık sanıp gelişmeyi durdurmamaktır.`
    : `${nameA} ve ${nameB} arasındaki ilişki ${score} puanlık bir uyum tablosu çiziyor. ${curated?.reason ?? elementNarrative[kind]} ${profileA.traitSummary.tr} ${profileB.traitSummary.tr}`;

  const sections: CompatibilitySection[] = [
    {
      heading: "Genel uyum",
      body: sameSign
        ? `İki ${nameA} bir araya geldiğinde ortak dil kurmak kolaydır. ${elementNarrative.same} Zorluk, ikinizin de aynı anda aynı şeyden yorulması ve aynı konuda inat etmesidir.`
        : `${elementNarrative[kind]} ${modalityNarrative[modKey]}`,
    },
    {
      heading: "Aşk ve duygusal bağ",
      body: sameSign
        ? `${profileA.loveSummary.tr} Aynı burçtan iki kişi, duygusal ihtiyaçlarını benzer biçimde ifade eder. Bu ilk başta büyük bir rahatlıktır; zamanla, ikinizin de ihmal ettiği bir alan ortaya çıkabilir.`
        : `${nameA} tarafında: ${profileA.loveSummary.tr} ${nameB} tarafında: ${profileB.loveSummary.tr} İki yaklaşımın ortasında buluşmak, bu ilişkinin en belirleyici işidir.`,
    },
    {
      heading: "İletişim",
      body: sameSign
        ? `Birbirinizi yarım cümleden anlarsınız. Buradaki risk, konuşulması gerekeni "zaten anlaşıldı" varsayıp hiç dile getirmemektir.`
        : `${nameA} burcunu ${signRuler[a]}, ${nameB} burcunu ${signRuler[b]} yönetir. Bu iki gezegenin ritmi farklıdır: biri konuyu açma, diğeri kapatma hızını belirler. Anlaşmazlıklarda kelimelerden çok zamanlama sorun çıkarır.`,
    },
    {
      heading: "Uzun vadede birliktelik",
      body: sameSign
        ? `Ortak bir hayat kurmak bu eşleşmede zor değildir. Uzun vadede sizi ayakta tutan şey, ilişkiye dışarıdan yeni bir şey katmaya devam etmeniz olacak.`
        : `${profileA.careerSummary.tr} ${profileB.careerSummary.tr} Ortak hedeflerde ilerlerken bu iki çalışma biçimini birbirine rakip değil, birbirinin devamı olarak kurgulamak işe yarıyor.`,
    },
  ];

  const strengths = shuffle(strengthPool[kind], rng).slice(0, 3);
  const frictions = shuffle(frictionPool[kind], rng).slice(0, 3);

  const advice = pick(adviceByKind[kind], rng);

  const faqs = [
    {
      question: `${nameA} ve ${nameB} uyumlu mu?`,
      answer: `${nameA} — ${nameB} eşleşmesi ${score}/100 ile "${verdictFor(score).toLowerCase()}" aralığında değerlendirilir. ${curated?.reason ?? elementNarrative[kind]}`,
    },
    {
      question: `${nameA} ve ${nameB} ilişkisinde en sık hangi sorun çıkar?`,
      answer: `En sık karşılaşılan zorluk: ${frictions[0]?.toLowerCase() ?? "iletişim ritmindeki fark"}. ${advice}`,
    },
    {
      question: `${nameA} ve ${nameB} evlilikte anlaşır mı?`,
      answer: `Uzun vadeli birliktelikte belirleyici olan burç eşleşmesinden çok, iki tarafın farklılığı nasıl yönettiğidir. Bu eşleşmede güçlü yön ${strengths[0]?.toLowerCase() ?? "ortak tempo"}; üzerine çalışılması gereken yön ise ${frictions[0]?.toLowerCase() ?? "iletişim"}.`,
    },
  ];

  return {
    a,
    b,
    score,
    verdict: verdictFor(score),
    headline: sameSign
      ? `${nameA} – ${nameA} Uyumu`
      : `${nameA} – ${nameB} Uyumu`,
    summary,
    sections,
    strengths,
    frictions,
    advice,
    faqs,
  };
}

// Best matches for a sign, computed across all 12 partners rather than the
// three curated ones, so the compatibility hub can rank a full row.
export function getRankedPartners(sign: ZodiacSign) {
  return zodiacSigns
    .map((other) => ({ sign: other, score: scoreFor(sign, other) }))
    .sort((x, y) => y.score - x.score);
}

export function getCompatibilityScore(a: ZodiacSign, b: ZodiacSign) {
  return scoreFor(a, b);
}
