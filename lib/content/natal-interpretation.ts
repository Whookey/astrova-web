import type { ZodiacSign } from "@/lib/domain/astrova";
import {
  aspectNameTr,
  houseMeaningTr,
  planetMeaningTr,
  planetNameTr,
  type NatalChart,
} from "@/lib/astrology/natal";
import { elementTr, modalityTr, signNameTr } from "./astro-basics";

// The free reading.
//
// Written by hand for the placements people actually look up — Sun, Moon and
// rising, the "big three" — and composed for the outer planets, which are
// generational: everyone born within a few years shares them, so a paragraph
// pretending otherwise would be dishonest.

export const sunInSign: Record<ZodiacSign, string> = {
  aries:
    "Kendini harekete geçerek tanıyorsun. Düşünmeden atlamak bazen zarar veriyor ama beklemek sana daha çok zarar veriyor. Enerjin başlangıçlarda en yüksek, bitirme kısmında düşüyor.",
  taurus:
    "Güvenlik senin için lüks değil, temel ihtiyaç. Yavaş karar alıyorsun ama aldığın kararın arkasında yıllarca duruyorsun. Değişim sana zorla dayatıldığında en çok direndiğin an oluyor.",
  gemini:
    "Zihnin sürekli açık ve bu hem en güçlü hem en yorucu yanın. Merak seni her yere götürüyor, ama aynı merak bir işi bitirmeden diğerine geçmene de sebep oluyor.",
  cancer:
    "Duygusal hafızan çok güçlü; insanların sana nasıl davrandığını yıllar sonra bile hatırlıyorsun. Korumacı tarafın yakınlarına güven veriyor, ama kendini korumayı çoğu zaman en sona bırakıyorsun.",
  leo:
    "Görülmek senin için gösteriş değil, varoluşsal bir ihtiyaç. Cömertsin ve bunu karşılıksız yapıyorsun, ama takdir görmediğinde beklediğinden daha fazla incindiğini fark ediyorsun.",
  virgo:
    "Detayları başkalarının göremediği bir çözünürlükte görüyorsun. Bu seni son derece yetkin yapıyor, ama aynı bakış kendine çevrildiğinde acımasız bir iç eleştirmene dönüşüyor.",
  libra:
    "İlişki içinde düşünüyorsun; kararlarını tek başına değil, karşındakini hesaba katarak veriyorsun. Bu seni iyi bir dengeleyici yapıyor ama kendi isteğini söylemeyi geciktiriyor.",
  scorpio:
    "Yüzeyle yetinmiyorsun, her şeyin altındaki gerçek nedeni arıyorsun. Güvendiğinde tamamen güveniyorsun; güvenin kırıldığında geri dönüş neredeyse hiç olmuyor.",
  sagittarius:
    "Anlam arayışı seni sürekli hareket halinde tutuyor. Dürüstlüğün bazen kırıcı olacak kadar açık. Sıkıştığını hissettiğin an, kaçış planı yapmaya başlıyorsun.",
  capricorn:
    "Uzun vadeli düşünüyorsun ve sabrın çoğu insandan fazla. Sorumluluğu erken üstlenmişsin, bu seni olgunlaştırdı ama dinlenmeyi öğrenmeni de geciktirdi.",
  aquarius:
    "Kalabalığın gittiği yöne otomatik olarak gitmiyorsun; önce nedenini soruyorsun. Fikirlerde özgürsün ama duygusal yakınlıkta mesafeni korumayı tercih ediyorsun.",
  pisces:
    "Sınırların geçirgen; başkalarının duygusunu kendi duygun sanabiliyorsun. Sezgin çok kuvvetli, ama gerçeklikle aranda bir tampon kurmadığında kolayca tükeniyorsun.",
};

export const moonInSign: Record<ZodiacSign, string> = {
  aries: "Duyguların hızlı geliyor ve hızlı geçiyor. Öfkeni bastırmak yerine hemen boşaltman gerekiyor, yoksa bedeninde birikiyor.",
  taurus: "Sakinleşmek için somut şeylere ihtiyacın var: bilinen bir yer, bilinen bir yemek, bilinen bir insan. Ani değişiklikler seni duygusal olarak dengesizleştiriyor.",
  gemini: "Hissettiğini konuşarak çözüyorsun. Anlatacak kimse olmadığında duygu zihninde döngüye giriyor ve büyüyor.",
  cancer: "İhtiyaçların derin ve açıkça söylemekte zorlanıyorsun. Kendini güvende hissettiğin bir alan olmadan gerçekten dinlenemiyorsun.",
  leo: "Duygusal olarak fark edilmeye ihtiyacın var. Görmezden gelinmek, sana kızılmaktan daha çok zorluyor.",
  virgo: "Kaygını düzen kurarak yönetiyorsun. Ortalık dağınıkken içerisi de dağınık oluyor; bu bir takıntı değil, senin regülasyon yöntemin.",
  libra: "Çatışma seni fiziksel olarak rahatsız ediyor. Huzuru korumak için kendi ihtiyacını erteliyorsun ve bu birikince beklenmedik anda patlıyor.",
  scorpio: "Duyguların yoğun ve gizli. Kimseye göstermediğin bir iç dünyan var; oraya birini almak senin için büyük bir karar.",
  sagittarius: "Kapana kısılmak en zorlandığın duygu. Nefes almak için fiziksel ya da zihinsel bir açık alana ihtiyacın var.",
  capricorn: "Duygularını yönetilmesi gereken bir iş gibi ele alıyorsun. Güçlü görünmek sana güvenli geliyor ama yardım istemeyi çok geciktiriyorsun.",
  aquarius: "Duyguya mesafeden bakabiliyorsun, bu kriz anında işine yarıyor. Ama aynı mesafe, yakınlık kurman gereken anda araya giriyor.",
  pisces: "Etrafındaki duygusal iklimi süngerin su çektiği gibi çekiyorsun. Yalnız kalıp boşaltmadığın sürece neyin sana ait olduğunu ayırt edemiyorsun.",
};

export const risingInSign: Record<ZodiacSign, string> = {
  aries: "İlk izlenimin doğrudan ve enerjik. İnsanlar seni cesur buluyor, bazen de fazla hızlı.",
  taurus: "Sakin ve güven veren bir ilk izlenim bırakıyorsun. Aceleci görünmüyorsun, bu insanları rahatlatıyor.",
  gemini: "Meraklı ve konuşkan görünüyorsun. Ortama uyum sağlaman hızlı, ilk teması sen kuruyorsun.",
  cancer: "Korumacı ve dikkatli bir izlenim veriyorsun. İnsanlar sana çabuk açılıyor.",
  leo: "Girdiğin ortamda fark ediliyorsun. Sıcaklığın ve duruşun senden önce konuşuyor.",
  virgo: "Ölçülü ve düzenli görünüyorsun. İnsanlar sana iş sorumluluğu vermekte tereddüt etmiyor.",
  libra: "Kibar ve uyumlu bir izlenim bırakıyorsun. İlk karşılaşmalarda çatışmayı yumuşatan taraf sensin.",
  scorpio: "Mesafeli ve yoğun görünüyorsun. İnsanlar seni hemen çözemediğini hissediyor, bu merak uyandırıyor.",
  sagittarius: "Rahat ve iyimser görünüyorsun. Ortama enerji getiren kişi genelde sen oluyorsun.",
  capricorn: "Ciddi ve güvenilir bir izlenim veriyorsun. Yaşından büyük görünmek sana tanıdık gelir.",
  aquarius: "Farklı ve bağımsız görünüyorsun. Kalıba girmediğin ilk bakışta anlaşılıyor.",
  pisces: "Yumuşak ve ulaşılabilir görünüyorsun. İnsanlar yanında rahatlıyor ve çabuk dertleşiyor.",
};

// Outer planets move slowly enough that everyone in a birth cohort shares them.
const GENERATIONAL = new Set(["uranus", "neptune", "pluto"]);

export type InterpretationSection = { heading: string; body: string };

export function buildNatalReading(chart: NatalChart): InterpretationSection[] {
  const sections: InterpretationSection[] = [];

  const sun = chart.planets.find((p) => p.planet === "sun");
  const moon = chart.planets.find((p) => p.planet === "moon");

  if (sun) {
    sections.push({
      heading: `Güneş ${signNameTr[sun.sign]} — kimliğin`,
      body: sunInSign[sun.sign],
    });
  }

  if (moon) {
    sections.push({
      heading: `Ay ${signNameTr[moon.sign]} — duygusal ihtiyacın`,
      body: moonInSign[moon.sign],
    });
  }

  if (chart.hasBirthTime) {
    sections.push({
      heading: `Yükselen ${signNameTr[chart.ascendant.sign]} — dışarıdan görünüşün`,
      body: risingInSign[chart.ascendant.sign],
    });
  }

  // Element balance, stated as what it means rather than as a bare count.
  const { fire, earth, air, water } = chart.elementCounts;
  const pairs = [
    ["fire", fire],
    ["earth", earth],
    ["air", air],
    ["water", water],
  ] as const;
  const strongest = [...pairs].sort((a, b) => b[1] - a[1])[0];
  const weakest = [...pairs].sort((a, b) => a[1] - b[1])[0];

  const elementNotes: Record<string, string> = {
    fire: "harekete geçmek, risk almak ve heyecan",
    earth: "somutlaştırmak, sürdürmek ve güvence",
    air: "düşünmek, konuşmak ve mesafe alabilmek",
    water: "hissetmek, bağ kurmak ve sezmek",
  };

  sections.push({
    heading: "Element dengen",
    body:
      `Haritanda en baskın element ${elementTr[strongest[0]].toLowerCase()} (${strongest[1]}/10). ` +
      `Bu, ${elementNotes[strongest[0]]} konularının senin doğal alanın olduğu anlamına geliyor. ` +
      `En az temsil edilen element ise ${elementTr[weakest[0]].toLowerCase()} (${weakest[1]}/10); ` +
      `${elementNotes[weakest[0]]} tarafı senin için öğrenilmesi gereken, kendiliğinden gelmeyen alan.`,
  });

  const modalityPairs: Array<["cardinal" | "fixed" | "mutable", number]> = [
    ["cardinal", chart.modalityCounts.cardinal],
    ["fixed", chart.modalityCounts.fixed],
    ["mutable", chart.modalityCounts.mutable],
  ];
  const dominantModality = [...modalityPairs].sort((a, b) => b[1] - a[1])[0];

  const modalityNotes: Record<string, string> = {
    cardinal: "başlatmakta güçlüsün, sürdürmek daha çok çaba istiyor",
    fixed: "sürdürmekte güçlüsün, yön değiştirmek zor geliyor",
    mutable: "uyum sağlamakta güçlüsün, bir şeyde sabit kalmak zor geliyor",
  };

  sections.push({
    heading: "Çalışma biçimin",
    body:
      `Baskın modaliten ${modalityTr[dominantModality[0]].toLowerCase()} (${dominantModality[1]}/10): ` +
      `${modalityNotes[dominantModality[0]]}.`,
  });

  // Personal planets in houses — only meaningful when the birth time is known.
  if (chart.hasBirthTime) {
    const personal = chart.planets.filter(
      (p) => !GENERATIONAL.has(p.planet) && p.planet !== "sun" && p.planet !== "moon",
    );
    const lines = personal.map(
      (p) =>
        `${planetNameTr[p.planet]} ${signNameTr[p.sign]} burcunda ve ${p.house}. evde: ` +
        `${planetMeaningTr[p.planet]} konusu senin için ${houseMeaningTr[p.house]} alanında belirginleşiyor.`,
    );
    sections.push({ heading: "Kişisel gezegenlerin", body: lines.join(" ") });
  }

  // The three tightest aspects, which is what actually shapes a chart.
  const tight = chart.aspects.filter((a) => a.orb < 4).slice(0, 3);
  if (tight.length > 0) {
    sections.push({
      heading: "En belirgin açıların",
      body: tight
        .map(
          (a) =>
            `${planetNameTr[a.a]} – ${planetNameTr[a.b]} ${aspectNameTr[a.kind].toLowerCase()} ` +
            `(${a.orb.toFixed(1)}° orb): ${planetMeaningTr[a.a]} ile ${planetMeaningTr[a.b]} ` +
            `birbirine sıkı bağlı çalışıyor.`,
        )
        .join(" "),
    });
  }

  const generational = chart.planets.filter((p) => GENERATIONAL.has(p.planet));
  sections.push({
    heading: "Kuşak gezegenlerin",
    body:
      generational
        .map((p) => `${planetNameTr[p.planet]} ${signNameTr[p.sign]}`)
        .join(", ") +
      ". Bu gezegenler burçta yıllarca kaldığı için senin yaşıtlarının çoğunda aynı konumda. " +
      "Kişisel anlamları, hangi eve düştükleri ve kişisel gezegenlerinle kurdukları açılarla ortaya çıkar.",
  });

  return sections;
}
