import type { ZodiacSign } from "@/lib/domain/astrova";

type CompatibilityEntry = {
  sign: ZodiacSign;
  score: number;
  reason: string;
};

const compatibilityMap: Record<ZodiacSign, CompatibilityEntry[]> = {
  aries: [
    { sign: "leo", score: 94, reason: "Aynı ateş enerjisiyle motivasyon ve tempo yüksek kalır." },
    { sign: "sagittarius", score: 92, reason: "Özgürlük ve hareket alanı birbirini besler." },
    { sign: "gemini", score: 87, reason: "Hızlı iletişim ve merak ilişkide canlılık sağlar." },
  ],
  taurus: [
    { sign: "virgo", score: 93, reason: "Düzen ve güven teması ilişkide güçlü bir zemin kurar." },
    { sign: "capricorn", score: 91, reason: "Uzun vadeli planlar ve sadakat uyumu artırır." },
    { sign: "cancer", score: 86, reason: "Duygusal güven ve sıcaklık birbirini tamamlar." },
  ],
  gemini: [
    { sign: "libra", score: 93, reason: "Sohbet, fikir akışı ve sosyal uyum çok güçlüdür." },
    { sign: "aquarius", score: 91, reason: "Zihinsel paylaşım ve özgün bakış ortak payda yaratır." },
    { sign: "aries", score: 87, reason: "Enerji ve hız birlikte ilişkiye dinamizm katar." },
  ],
  cancer: [
    { sign: "scorpio", score: 92, reason: "Duygusal derinlik ve bağlılık beklentisi örtüşür." },
    { sign: "pisces", score: 91, reason: "Empati ve sezgi ilişkide doğal bir akış sağlar." },
    { sign: "taurus", score: 86, reason: "Sakinlik ve güven hissi ilişkiyi dengeler." },
  ],
  leo: [
    { sign: "aries", score: 94, reason: "Cesaret ve görünürlük enerjisi birlikte güçlenir." },
    { sign: "sagittarius", score: 90, reason: "Neşe ve keşif isteği ortak ritim yakalar." },
    { sign: "libra", score: 85, reason: "Sosyal uyum ve karşılıklı takdir bağı kuvvetlendirir." },
  ],
  virgo: [
    { sign: "taurus", score: 93, reason: "Pratik yaklaşım ve istikrar beklentisi uyumludur." },
    { sign: "capricorn", score: 92, reason: "Hedef odaklılık ve disiplin ortak dil oluşturur." },
    { sign: "cancer", score: 84, reason: "Özen ve şefkat dengeli bir bağ kurar." },
  ],
  libra: [
    { sign: "gemini", score: 93, reason: "İletişim ve sosyal denge ilişkide akıcılık sağlar." },
    { sign: "aquarius", score: 90, reason: "Fikir birliği ve özgür alan ihtiyacı örtüşür." },
    { sign: "leo", score: 85, reason: "Sıcak ilgi ve estetik uyum ilişkiyi canlandırır." },
  ],
  scorpio: [
    { sign: "cancer", score: 92, reason: "Güven ve duygusal bağlılık ihtiyacı güçlü eşleşir." },
    { sign: "pisces", score: 90, reason: "Sezgisel bağ ve derin paylaşım yüksek uyum üretir." },
    { sign: "virgo", score: 82, reason: "Sadakat ve dikkatli yaklaşım ilişkiye yapı katar." },
  ],
  sagittarius: [
    { sign: "aries", score: 92, reason: "Macera ve hareket enerjisi ortak hedefleri hızlandırır." },
    { sign: "leo", score: 90, reason: "Pozitif tutum ve cesaret ilişkide yüksek tempo yaratır." },
    { sign: "aquarius", score: 86, reason: "Bağımsızlık ve keşif alanı birbirini destekler." },
  ],
  capricorn: [
    { sign: "taurus", score: 91, reason: "Güven ve sorumluluk bilinciyle sağlam bağ kurulur." },
    { sign: "virgo", score: 92, reason: "Düzenli ilerleyiş ve hedef disiplini çok uyumludur." },
    { sign: "scorpio", score: 84, reason: "Kararlılık ve sadakat ilişkiye derinlik katar." },
  ],
  aquarius: [
    { sign: "gemini", score: 91, reason: "Zihinsel uyum ve yenilik isteği ilişkiyi besler." },
    { sign: "libra", score: 90, reason: "Sosyal denge ve fikir ortaklığı güçlüdür." },
    { sign: "sagittarius", score: 86, reason: "Özgürlük ve keşif alanı çatışmadan ilerler." },
  ],
  pisces: [
    { sign: "cancer", score: 91, reason: "Empati ve duygusal güven teması yüksek uyum sağlar." },
    { sign: "scorpio", score: 90, reason: "Derin bağ kurma biçimi doğal biçimde örtüşür." },
    { sign: "taurus", score: 83, reason: "Yumuşaklık ve sakinlik ilişkide güven alanı açar." },
  ],
};

export function getCompatibleSigns(sign: ZodiacSign) {
  return compatibilityMap[sign] ?? [];
}

export function isCompatibleWith(base: ZodiacSign, candidate: ZodiacSign) {
  return compatibilityMap[base]?.some((entry) => entry.sign === candidate) ?? false;
}
