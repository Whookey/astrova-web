import { apiSuccess } from "@/lib/api/response";
import { buildDailyHoroscope, formatDateKeyTr } from "@/lib/content/daily-horoscope-content";
import { getCompatibilityReport, getCompatibilityScore } from "@/lib/content/compatibility-content";
import { getZodiacProfile } from "@/lib/content/public-content";
import { signNameTr } from "@/lib/content/astro-basics";
import { publicSiteUrl } from "@/lib/config/env";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { getDateKey } from "@/lib/time/date-key";

// Sosyal medya üretiminin okuduğu tek kaynak.
//
// Instagram tarafı ayrı bir programda çalışıyor (Python, ffmpeg, seslendirme)
// ve metnini kendi üretseydi ortada iki astroloji sitesi olurdu: biri
// astro-va.com'da yazan, biri Instagram'da konuşan, ve ikisi ilk gün
// birbirinden ayrılırdı. Paylaşımı gören kişi siteye geldiğinde başka bir şey
// bulursa geri gelmiyor.
//
// Bu yüzden burada yeni hiçbir şey üretilmiyor: sayfaların kendi üreteçleri
// çağrılıyor ve çıktı olduğu gibi veriliyor. Paylaşımdaki cümle, o burcun
// sayfasındaki cümlenin aynısı.
//
// Uç nokta herkese açık ve bilerek: içeriğin tamamı zaten yayımlanmış
// sayfalarda duruyor, bir sır taşımıyor. Kimlik doğrulaması eklemek yalnızca
// sosyal üreticiye taşınacak bir anahtar daha demek olurdu.

export const revalidate = 3600;

/** Instagram'a çıkacak günün formatı — hangi gün hangisi, sabit bir döngü. */
const ROTATION = [
  "gunun_burclari",
  "burc_uyumu",
  "yukselen",
  "gunun_burclari",
  "tek_burc",
  "burc_uyumu",
  "dogum_haritasi",
] as const;

export type SocialFormat = (typeof ROTATION)[number];

/** Gün numarasından deterministik seçim: aynı gün her çağrıda aynı cevap. */
function daysSinceEpoch(dateKey: string) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("gun") ?? "")
    ? (url.searchParams.get("gun") as string)
    : getDateKey();

  const day = daysSinceEpoch(dateKey);
  const site = publicSiteUrl.replace(/\/$/, "");

  const signs = zodiacSigns.map((sign) => {
    const daily = buildDailyHoroscope(sign, dateKey);
    const profile = getZodiacProfile(sign);
    return {
      sign,
      nameTr: signNameTr[sign],
      element: profile.element.tr,
      traitSummary: profile.traitSummary.tr,
      headline: daily.headline,
      summary: daily.summary,
      advice: daily.advice,
      mood: daily.mood,
      luckyNumber: daily.luckyNumber,
      luckyColor: daily.luckyColor,
      compatibleSign: signNameTr[daily.compatibleSign],
      url: `${site}/horoscope/daily/${sign}`,
    };
  });

  // Günün burcu ve günün çifti: gün numarasından türetiliyor, böylece bir
  // burç ya da çift arka arkaya iki kez seçilmiyor ve seçim tekrar
  // üretilebilir kalıyor.
  const focusSign = zodiacSigns[day % 12] as ZodiacSign;
  const pairA = zodiacSigns[day % 12] as ZodiacSign;
  const pairB = zodiacSigns[(day * 5 + 3) % 12] as ZodiacSign;
  const partner = (pairA === pairB ? zodiacSigns[(day * 5 + 4) % 12] : pairB) as ZodiacSign;

  const report = getCompatibilityReport(pairA, partner);

  return apiSuccess({
    date: dateKey,
    dateTr: formatDateKeyTr(dateKey),
    format: ROTATION[day % ROTATION.length],
    site,
    signs,
    focus: {
      sign: focusSign,
      nameTr: signNameTr[focusSign],
      url: `${site}/horoscope/daily/${focusSign}`,
    },
    pair: {
      a: pairA,
      aNameTr: signNameTr[pairA],
      b: partner,
      bNameTr: signNameTr[partner],
      score: getCompatibilityScore(pairA, partner),
      summary: report.summary,
      sections: report.sections.map((section) => ({
        heading: section.heading,
        body: section.body,
      })),
      url: `${site}/compatibility/${pairA}/${partner}`,
    },
    links: {
      natal: `${site}/dogum-haritasi`,
      rising: `${site}/yukselen-burc-hesaplama`,
      synastry: `${site}/iliski-raporu`,
      daily: `${site}/horoscope`,
    },
  });
}
