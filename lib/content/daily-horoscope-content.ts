import type { ZodiacSign } from "@/lib/domain/astrova";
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
} from "./astro-basics";

// Deterministic daily horoscope copy for the public pages.
//
// The signed-in product generates horoscopes with OpenAI and caches them in
// Postgres, but the public pages must render for a crawler at any hour, with an
// empty cache and no API key — an empty page is worse than a generated one.
// So the public surface always has this fallback: seeded by (sign, date), it
// produces stable text that differs per sign and per day, and the DB copy is
// layered on top when it exists.

export type DailySection = {
  key: "genel" | "ask" | "kariyer" | "para" | "enerji";
  heading: string;
  body: string;
};

export type DailyHoroscopeContent = {
  sign: ZodiacSign;
  dateKey: string;
  headline: string;
  summary: string;
  sections: DailySection[];
  advice: string;
  luckyNumber: number;
  luckyColor: string;
  luckyTime: string;
  compatibleSign: ZodiacSign;
  mood: string;
  source: "generated" | "editorial";
};

const luckyColors = [
  "Lacivert", "Mor", "Zümrüt yeşili", "Bordo", "Turkuaz", "Altın sarısı",
  "Gümüş grisi", "Şeftali", "Antrasit", "Fildişi", "Nar kırmızısı", "Petrol mavisi",
];

const luckyTimes = [
  "09:00 – 11:00", "11:00 – 13:00", "13:00 – 15:00",
  "14:30 – 16:30", "16:00 – 18:00", "18:00 – 20:00", "20:00 – 22:00",
];

const moods = [
  "Odaklı", "Sakin", "Hareketli", "Düşünceli", "Cesur",
  "Duygusal", "Üretken", "Meraklı", "Kararlı", "Yaratıcı",
];

const elementOpeners: Record<Element, string[]> = {
  fire: [
    "Gün, harekete geçmek isteyen bir enerjiyle açılıyor.",
    "Bugün içindeki hız, seni her zamankinden erken harekete geçirebilir.",
    "Başlatmak istediğin şeyin zamanı bugün olabilir.",
  ],
  earth: [
    "Bugün acele etmeyen, adım adım ilerleyen bir enerji hâkim.",
    "Gün, somut olanı görmeni kolaylaştıran bir zeminle başlıyor.",
    "Bugünün ritmi yavaş ama sağlam; bu sana yarıyor.",
  ],
  air: [
    "Zihnin bugün her zamankinden hızlı çalışıyor.",
    "Gün, konuşmalar ve yeni fikirlerle şekilleniyor.",
    "Bugün bağlantı kurmak, tek başına düşünmekten daha verimli.",
  ],
  water: [
    "Bugün sezgin, mantığından bir adım önde gidiyor.",
    "Gün, hissettiklerini fark etmen için sakin bir alan açıyor.",
    "Bugünün enerjisi içeriye dönük; bu bir yavaşlama değil, derinleşme.",
  ],
};

const loveLines = [
  "İlişkinde söylenmeyi bekleyen bir cümle var; bugün onu söylemek için iyi bir gün.",
  "Yakınındaki kişinin bugün senden beklediği şey çözüm değil, yalnızca dinlenmek olabilir.",
  "Duygusal konularda acele etme; bugün net görünen şey yarın daha da netleşecek.",
  "Küçük bir jest, uzun bir konuşmadan daha fazlasını anlatabilir.",
  "Bekârsan, beklemediğin bir ortamdan gelen bir yakınlaşma dikkatini çekebilir.",
  "İlişkindeki tekrar eden bir tartışmanın altındaki asıl konuyu bugün fark edebilirsin.",
];

const careerLines = [
  "İş tarafında bugün önceliklendirme, çok çalışmaktan daha değerli.",
  "Bir konuda söz almak istiyorsan, gün içi erken saatler daha uygun.",
  "Ertelediğin bir görevi bugün bitirmek, hafta boyunca üzerinden yükü alacak.",
  "Bir ekip arkadaşınla aranda kalan pürüzü konuşmak bugün kolaylaşıyor.",
  "Detayları gözden geçirmeden onay verme; bugün küçük bir atlama pahalıya mal olabilir.",
  "Uzun süredir düşündüğün fikri yazıya dökmek için verimli bir gün.",
];

const moneyLines = [
  "Bütçende plansız görünen bir kalem var; bugün ona bakmak iyi gelir.",
  "Bugün alınan hızlı harcama kararları, yarın gözden geçirilmek isteyebilir.",
  "Küçük ama düzenli bir birikim adımı bugün başlatılabilir.",
  "Bir ödeme veya abonelik gözden kaçmış olabilir; kısa bir kontrol yeterli.",
  "Maddi konuda birine danışmak, tek başına karar vermekten daha güvenli.",
  "Bugün beklenmedik bir gider çıkabilir; esnek bir pay bırakmak rahatlatır.",
];

const energyLines = [
  "Fiziksel olarak kendini toparlamak için kısa yürüyüşler bugün işe yarıyor.",
  "Uyku düzenin bugünkü ruh halini doğrudan etkiliyor.",
  "Ekran başında geçen süreyi bilinçli olarak bölmek konsantrasyonunu artırır.",
  "Su içmeyi ve öğün atlamamayı önemsemen gereken bir gün.",
  "Zihinsel yorgunluk fiziksel yorgunluk gibi hissedilebilir; mola gerçek bir çözüm.",
  "Bugün bedenine kulak ver; zorlamak yerine ritmini takip etmek daha verimli.",
];

const adviceLines = [
  "Bugün tek bir şeyi tam yapmak, üç şeyi yarım bırakmaktan iyi.",
  "Söylemek istediğin şeyi ertelemeden, ama sakinken söyle.",
  "Bir karar seni yoruyorsa, muhtemelen henüz yeterli bilgin yok.",
  "Kendine bugün için küçük ve ulaşılabilir tek bir hedef koy.",
  "Hayır demek, bugün enerjini korumanın en pratik yolu.",
  "Bugün hızlanmak yerine netleşmeyi dene.",
];

const cosmicThemes = [
  "Ay'ın konumu duygusal farkındalığı öne çıkarıyor",
  "Merkür etkisi iletişimi ve zihinsel akışı canlandırıyor",
  "Venüs etkisi ilişkileri ve estetik duyguyu güçlendiriyor",
  "Mars etkisi cesaret ve girişim enerjisini artırıyor",
  "Jüpiter etkisi genişleme ve iyimserlik getiriyor",
  "Satürn etkisi sorumluluk ve sabır temasını öne çıkarıyor",
  "Güneş etkisi özgüven ve görünürlük alanını aydınlatıyor",
  "Uranüs etkisi beklenmedik değişimlere alan açıyor",
];

const weekdayNames = [
  "Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi",
];

export function formatDateKeyTr(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const monthNames = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
  ];
  if (!year || !month || !day) return dateKey;
  const weekday = weekdayNames[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${day} ${monthNames[month - 1]} ${year}, ${weekday}`;
}

const compatibleByElement: Record<Element, ZodiacSign[]> = {
  fire: ["leo", "aries", "sagittarius", "gemini", "libra", "aquarius"],
  earth: ["taurus", "virgo", "capricorn", "cancer", "scorpio", "pisces"],
  air: ["gemini", "libra", "aquarius", "aries", "leo", "sagittarius"],
  water: ["cancer", "scorpio", "pisces", "taurus", "virgo", "capricorn"],
};

export function buildDailyHoroscope(
  sign: ZodiacSign,
  dateKey: string,
): DailyHoroscopeContent {
  const rng = createRng(hashSeed(`daily:${sign}:${dateKey}`));
  const profile = getZodiacProfile(sign);
  const name = signNameTr[sign];
  const element = signElement[sign];
  const theme = pick(cosmicThemes, rng);

  const opener = pick(elementOpeners[element], rng);
  const compatiblePool = compatibleByElement[element].filter((item) => item !== sign);
  const compatibleSign = pick(compatiblePool, rng);

  const summary = `${opener} ${theme}. ${name} burcu için bugünün ana teması, kendi doğal ritmini zorlamadan kullanmak. ${profile.traitSummary.tr}`;

  const sections: DailySection[] = [
    {
      key: "genel",
      heading: "Günün genel enerjisi",
      body: `${summary} ${signRuler[sign]} yönetiminde olan ${name} burcu, bugün özellikle ${
        signModality[sign] === "cardinal"
          ? "yeni bir şey başlatma"
          : signModality[sign] === "fixed"
            ? "başladığı işi sürdürme"
            : "değişen koşullara uyum sağlama"
      } konusunda güçlü. ${pick(adviceLines, rng)}`,
    },
    {
      key: "ask",
      heading: "Aşk ve ilişkiler",
      body: `${pick(loveLines, rng)} ${profile.loveSummary.tr}`,
    },
    {
      key: "kariyer",
      heading: "Kariyer ve iş",
      body: `${pick(careerLines, rng)} ${profile.careerSummary.tr}`,
    },
    {
      key: "para",
      heading: "Para ve finans",
      body: `${pick(moneyLines, rng)} ${profile.moneySummary.tr}`,
    },
    {
      key: "enerji",
      heading: "Enerji ve sağlık",
      body: `${pick(energyLines, rng)} Bugünkü genel ruh hâlin "${pick(moods, rng).toLowerCase()}" kelimesiyle özetlenebilir.`,
    },
  ];

  return {
    sign,
    dateKey,
    headline: `${name} Burcu Günlük Yorum — ${formatDateKeyTr(dateKey)}`,
    summary,
    sections,
    advice: pick(adviceLines, rng),
    luckyNumber: 1 + Math.floor(rng() * 49),
    luckyColor: pick(luckyColors, rng),
    luckyTime: pick(luckyTimes, rng),
    compatibleSign,
    mood: pick(moods, rng),
    source: "generated",
  };
}
