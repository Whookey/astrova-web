import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";

export type PublicLocale = "tr" | "en";
export type GuidePeriod = "weekly" | "monthly" | "yearly";

type ZodiacProfile = {
  sign: ZodiacSign;
  names: Record<PublicLocale, string>;
  element: Record<PublicLocale, string>;
  modality: Record<PublicLocale, string>;
  traitSummary: Record<PublicLocale, string>;
  loveSummary: Record<PublicLocale, string>;
  careerSummary: Record<PublicLocale, string>;
  moneySummary: Record<PublicLocale, string>;
};

export const supportedLocales: PublicLocale[] = ["tr", "en"];

export const localeMeta: Record<PublicLocale, { label: string; appLabel: string }> = {
  tr: { label: "Türkçe", appLabel: "Astrova Türkiye" },
  en: { label: "English", appLabel: "Astrova Global" },
};

const profiles: Record<ZodiacSign, ZodiacProfile> = {
  aries: {
    sign: "aries",
    names: { tr: "Koç", en: "Aries" },
    element: { tr: "Ateş", en: "Fire" },
    modality: { tr: "Öncü", en: "Cardinal" },
    traitSummary: {
      tr: "Koç burcu hızlı karar alır, başlangıç enerjisi yüksektir ve doğrudan ilerlemeyi sever.",
      en: "Aries moves fast, starts early, and prefers direct action over long hesitation.",
    },
    loveSummary: {
      tr: "Aşkta netlik ve heyecan arar, duygularını saklamadan göstermeyi tercih eder.",
      en: "In love, Aries values honesty and spark, expressing feelings in a straightforward way.",
    },
    careerSummary: {
      tr: "İş tarafında hız, inisiyatif ve sonuç odaklı yaklaşım en güçlü tarafıdır.",
      en: "At work, initiative and momentum are key strengths for Aries.",
    },
    moneySummary: {
      tr: "Harcamada ani kararlar olabilir; kısa planlar bütçeyi dengelemeye yardımcı olur.",
      en: "Spending can be impulsive, so short planning cycles help balance money flow.",
    },
  },
  taurus: {
    sign: "taurus",
    names: { tr: "Boğa", en: "Taurus" },
    element: { tr: "Toprak", en: "Earth" },
    modality: { tr: "Sabit", en: "Fixed" },
    traitSummary: {
      tr: "Boğa burcu istikrar, güven ve konforu önemser; sağlam adımlarla ilerler.",
      en: "Taurus values stability, trust, and comfort, moving with grounded consistency.",
    },
    loveSummary: {
      tr: "İlişkide güven ve sadakat arar, uzun vadeli bağ kurmaya eğilimlidir.",
      en: "In relationships, Taurus seeks loyalty and emotional security.",
    },
    careerSummary: {
      tr: "Uzun soluklu projelerde sabrı ve düzenli çalışmasıyla öne çıkar.",
      en: "Taurus performs strongly in long-term projects through patience and routine.",
    },
    moneySummary: {
      tr: "Maddi güven önemli olduğu için bütçe yönetiminde dengeli davranır.",
      en: "Financial safety matters, so Taurus tends to make measured money decisions.",
    },
  },
  gemini: {
    sign: "gemini",
    names: { tr: "İkizler", en: "Gemini" },
    element: { tr: "Hava", en: "Air" },
    modality: { tr: "Değişken", en: "Mutable" },
    traitSummary: {
      tr: "İkizler burcu meraklı, sosyal ve iletişimde hızlıdır; farklı fikirleri kolayca bağlar.",
      en: "Gemini is curious, social, and quick in communication, connecting ideas with ease.",
    },
    loveSummary: {
      tr: "Aşkta zihinsel uyum ve sohbetin canlı kalması ilişkiyi besler.",
      en: "Mental chemistry and active conversation are central for Gemini in love.",
    },
    careerSummary: {
      tr: "Çoklu görev ve iletişim gerektiren alanlarda esnekliğiyle öne çıkar.",
      en: "Gemini thrives in communication-heavy and multi-context work.",
    },
    moneySummary: {
      tr: "Küçük ama sık harcamalar görülebilir; görünür takip fayda sağlar.",
      en: "Frequent small expenses are common, so visible tracking helps.",
    },
  },
  cancer: {
    sign: "cancer",
    names: { tr: "Yengeç", en: "Cancer" },
    element: { tr: "Su", en: "Water" },
    modality: { tr: "Öncü", en: "Cardinal" },
    traitSummary: {
      tr: "Yengeç burcu sezgisel, koruyucu ve duygusal bağlara önem veren bir yapıya sahiptir.",
      en: "Cancer is intuitive, protective, and deeply oriented toward emotional bonds.",
    },
    loveSummary: {
      tr: "İlişkide güvenli alan ve sıcak iletişim güçlü bir bağ oluşturur.",
      en: "Warm communication and emotional safety build strong relationships for Cancer.",
    },
    careerSummary: {
      tr: "Ekip içinde destekleyici rol alır, insan odaklı işlerde başarılıdır.",
      en: "Cancer works well in people-centered roles and supportive team structures.",
    },
    moneySummary: {
      tr: "Aile ve güven temalı harcamalar artabilir; öncelik listesi yardımcı olur.",
      en: "Home- and family-related spending can rise; prioritization keeps balance.",
    },
  },
  leo: {
    sign: "leo",
    names: { tr: "Aslan", en: "Leo" },
    element: { tr: "Ateş", en: "Fire" },
    modality: { tr: "Sabit", en: "Fixed" },
    traitSummary: {
      tr: "Aslan burcu görünürlük, yaratıcılık ve özgüvenle kendini ifade etmeyi sever.",
      en: "Leo enjoys visibility, creativity, and confident self-expression.",
    },
    loveSummary: {
      tr: "Aşkta değer görmek ve açık ilgi ilişkide motivasyonu artırır.",
      en: "Being appreciated and openly valued matters strongly to Leo in love.",
    },
    careerSummary: {
      tr: "Liderlik, sunum ve yaratıcı üretim isteyen alanlarda güçlüdür.",
      en: "Leo is strong in leadership, presentation, and creative output roles.",
    },
    moneySummary: {
      tr: "Kaliteli seçimlere yönelir; bütçeyi planlı tutmak konforu korur.",
      en: "Leo prefers quality choices, and structured budgeting supports sustainability.",
    },
  },
  virgo: {
    sign: "virgo",
    names: { tr: "Başak", en: "Virgo" },
    element: { tr: "Toprak", en: "Earth" },
    modality: { tr: "Değişken", en: "Mutable" },
    traitSummary: {
      tr: "Başak burcu düzen, detay ve fayda odaklı düşünerek verimli sonuç üretir.",
      en: "Virgo is practical, detail-oriented, and focused on useful outcomes.",
    },
    loveSummary: {
      tr: "İlişkide emek ve özen gösterir; küçük detaylar onun için önemlidir.",
      en: "Virgo expresses care through consistency and thoughtful detail.",
    },
    careerSummary: {
      tr: "Analiz, planlama ve operasyon gerektiren işlerde istikrarlı performans sağlar.",
      en: "Virgo excels in analytical, planning, and operational work.",
    },
    moneySummary: {
      tr: "Kontrollü harcama ve planlı birikim eğilimi güçlüdür.",
      en: "Virgo often manages money through controlled spending and planned saving.",
    },
  },
  libra: {
    sign: "libra",
    names: { tr: "Terazi", en: "Libra" },
    element: { tr: "Hava", en: "Air" },
    modality: { tr: "Öncü", en: "Cardinal" },
    traitSummary: {
      tr: "Terazi burcu uyum, denge ve adil yaklaşım arayışıyla ilişki merkezlidir.",
      en: "Libra is relationship-centered and seeks balance, harmony, and fairness.",
    },
    loveSummary: {
      tr: "Aşkta karşılıklı anlayış ve nazik iletişim ilişkileri güçlendirir.",
      en: "Mutual understanding and graceful communication strengthen Libra relationships.",
    },
    careerSummary: {
      tr: "Müzakere, ortak çalışma ve estetik duyarlılık isteyen alanlarda etkilidir.",
      en: "Libra performs well in collaboration, negotiation, and aesthetic-focused work.",
    },
    moneySummary: {
      tr: "Denge arayışı bütçeyi korur; ortak harcamalarda netlik önemlidir.",
      en: "Libra maintains balance best when shared spending is clearly defined.",
    },
  },
  scorpio: {
    sign: "scorpio",
    names: { tr: "Akrep", en: "Scorpio" },
    element: { tr: "Su", en: "Water" },
    modality: { tr: "Sabit", en: "Fixed" },
    traitSummary: {
      tr: "Akrep burcu derinlik, odak ve dönüşüm temalarında güçlü bir iradeye sahiptir.",
      en: "Scorpio is intense, focused, and naturally drawn to depth and transformation.",
    },
    loveSummary: {
      tr: "İlişkide güven ve bağlılık temel belirleyicidir; samimiyet çok önemlidir.",
      en: "Trust, loyalty, and emotional honesty are core for Scorpio in love.",
    },
    careerSummary: {
      tr: "Araştırma, strateji ve yüksek odak gerektiren alanlarda başarılıdır.",
      en: "Scorpio is effective in strategy, research, and high-focus professional settings.",
    },
    moneySummary: {
      tr: "Uzun vadeli güven için riskleri ölçerek ilerlemek avantaj sağlar.",
      en: "Measured risk-taking helps Scorpio build long-term financial confidence.",
    },
  },
  sagittarius: {
    sign: "sagittarius",
    names: { tr: "Yay", en: "Sagittarius" },
    element: { tr: "Ateş", en: "Fire" },
    modality: { tr: "Değişken", en: "Mutable" },
    traitSummary: {
      tr: "Yay burcu özgürlük, keşif ve geniş perspektif arayışıyla hareket eder.",
      en: "Sagittarius moves through life with curiosity, freedom, and big-picture vision.",
    },
    loveSummary: {
      tr: "İlişkide alan tanımak ve açık iletişim bağın sağlıklı kalmasını destekler.",
      en: "Space, honesty, and shared growth are vital in Sagittarius relationships.",
    },
    careerSummary: {
      tr: "Öğrenme, anlatma ve farklı deneyimler sunan işlerde motivasyonu artar.",
      en: "Sagittarius thrives in learning-driven and experience-rich career paths.",
    },
    moneySummary: {
      tr: "Seyahat ve deneyim harcamaları öne çıkabilir; net limit belirlemek faydalıdır.",
      en: "Experience-driven spending can rise, so practical limits keep finances stable.",
    },
  },
  capricorn: {
    sign: "capricorn",
    names: { tr: "Oğlak", en: "Capricorn" },
    element: { tr: "Toprak", en: "Earth" },
    modality: { tr: "Öncü", en: "Cardinal" },
    traitSummary: {
      tr: "Oğlak burcu hedef, sorumluluk ve uzun vadeli başarı odağıyla tanınır.",
      en: "Capricorn is known for long-term planning, responsibility, and steady achievement.",
    },
    loveSummary: {
      tr: "İlişkide ciddiyet ve güven duygusu bağın kalıcılığını artırır.",
      en: "Commitment and reliability are central values in Capricorn relationships.",
    },
    careerSummary: {
      tr: "Yapı kurma, süreç yönetimi ve liderlik isteyen işlerde güçlüdür.",
      en: "Capricorn excels in structure, process ownership, and leadership contexts.",
    },
    moneySummary: {
      tr: "Planlı tasarruf ve istikrarlı yatırım yaklaşımı güven sağlar.",
      en: "Strategic saving and consistent planning support Capricorn financial goals.",
    },
  },
  aquarius: {
    sign: "aquarius",
    names: { tr: "Kova", en: "Aquarius" },
    element: { tr: "Hava", en: "Air" },
    modality: { tr: "Sabit", en: "Fixed" },
    traitSummary: {
      tr: "Kova burcu yenilikçi, bağımsız ve topluluk vizyonu güçlü bir karakter taşır.",
      en: "Aquarius is independent, innovative, and future-oriented in social vision.",
    },
    loveSummary: {
      tr: "İlişkide arkadaşlık zemini ve zihinsel paylaşım güçlü bağ kurar.",
      en: "Friendship and shared ideas are foundational for Aquarius in love.",
    },
    careerSummary: {
      tr: "Teknoloji, fikir üretimi ve sosyal etki odaklı işlerde öne çıkar.",
      en: "Aquarius does well in innovation, technology, and impact-driven work.",
    },
    moneySummary: {
      tr: "Yeni alanlara yatırım isteği olabilir; çeşitlendirme dengeli sonuç verir.",
      en: "Aquarius may explore new opportunities; diversification helps reduce risk.",
    },
  },
  pisces: {
    sign: "pisces",
    names: { tr: "Balık", en: "Pisces" },
    element: { tr: "Su", en: "Water" },
    modality: { tr: "Değişken", en: "Mutable" },
    traitSummary: {
      tr: "Balık burcu sezgisel, empatik ve yaratıcı yönü yüksek bir duygusal derinlik taşır.",
      en: "Pisces is empathetic, intuitive, and highly creative in emotional expression.",
    },
    loveSummary: {
      tr: "Aşkta anlayış ve duygusal yakınlık ilişkiyi güçlendirir.",
      en: "Emotional closeness and compassion deepen Pisces relationships.",
    },
    careerSummary: {
      tr: "Yaratıcılık, yardım ve anlam odaklı alanlarda motive olur.",
      en: "Pisces thrives in meaningful, creative, and care-oriented career paths.",
    },
    moneySummary: {
      tr: "Duygusal harcamalara dikkat etmek, finansal dengeyi korumayı kolaylaştırır.",
      en: "Mindful spending helps Pisces keep finances balanced.",
    },
  },
};

type GlossaryTerm = {
  slug: string;
  title: Record<PublicLocale, string>;
  description: Record<PublicLocale, string>;
};

export const glossaryTerms: GlossaryTerm[] = [
  {
    slug: "yukselen-burc",
    title: { tr: "Yükselen Burç", en: "Rising Sign" },
    description: {
      tr: "Doğum anındaki doğu ufkunda yükselen burçtur. Dış dünyaya yansıyan ilk tavrı temsil eder.",
      en: "The zodiac sign rising on the eastern horizon at birth, often linked to first impressions.",
    },
  },
  {
    slug: "ay-burcu",
    title: { tr: "Ay Burcu", en: "Moon Sign" },
    description: {
      tr: "Duygusal ihtiyaçlar, iç dünya ve güven hissiyle ilgili temaları anlatır.",
      en: "Describes emotional needs, inner world, and how a person seeks comfort.",
    },
  },
  {
    slug: "elementler",
    title: { tr: "Elementler", en: "Elements" },
    description: {
      tr: "Ateş, toprak, hava ve su elementleri burçların temel eğilimlerini açıklar.",
      en: "Fire, Earth, Air, and Water represent core energetic tendencies in astrology.",
    },
  },
  {
    slug: "modaliteler",
    title: { tr: "Modaliteler", en: "Modalities" },
    description: {
      tr: "Öncü, sabit ve değişken modaliteler bir burcun hareket tarzını anlatır.",
      en: "Cardinal, fixed, and mutable modalities describe a sign's style of action.",
    },
  },
];

export function getZodiacProfile(sign: ZodiacSign) {
  return profiles[sign];
}

export function getAllZodiacProfiles() {
  return zodiacSigns.map((sign) => profiles[sign]);
}

export function getLocalizedSignName(sign: ZodiacSign, locale: PublicLocale) {
  return profiles[sign].names[locale];
}

export function getGuideTitle(locale: PublicLocale, sign: ZodiacSign, period: GuidePeriod) {
  const name = getLocalizedSignName(sign, locale);
  const labels = {
    weekly: locale === "tr" ? "Haftalık Rehber" : "Weekly Guide",
    monthly: locale === "tr" ? "Aylık Rehber" : "Monthly Guide",
    yearly: locale === "tr" ? "Yıllık Rehber" : "Yearly Guide",
  } as const;
  return `${name} ${labels[period]}`;
}

export function getGuideBody(locale: PublicLocale, sign: ZodiacSign, period: GuidePeriod) {
  const profile = getZodiacProfile(sign);
  if (locale === "tr") {
    const leadByPeriod: Record<GuidePeriod, string> = {
      weekly: "Bu hafta küçük ama net adımların etkisi büyük olabilir.",
      monthly: "Bu ay odaklandığın alanlarda düzenli ilerleme sonuç getirebilir.",
      yearly: "Bu yıl uzun vadeli hedeflerinde kalıcı düzen kurman öne çıkıyor.",
    };

    return `${leadByPeriod[period]} ${profile.careerSummary.tr} ${profile.moneySummary.tr}`;
  }

  const leadByPeriod: Record<GuidePeriod, string> = {
    weekly: "This week, small and clear actions can create strong momentum.",
    monthly: "This month, consistent focus may improve your progress noticeably.",
    yearly: "This year, long-term structure and rhythm can support durable growth.",
  };
  return `${leadByPeriod[period]} ${profile.careerSummary.en} ${profile.moneySummary.en}`;
}

