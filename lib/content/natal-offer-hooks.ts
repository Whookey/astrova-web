import { houseMeaningTr, planetNameTr, type NatalChart } from "@/lib/astrology/natal";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { signNameTr } from "@/lib/content/astro-basics";

/**
 * Detaylı rapor teklifinin altındaki kancalar — ziyaretçinin kendi haritasından.
 *
 * Teklif kartı herkese aynı cümleyi söylüyordu: "on gezegenin her birini kendi
 * burcu, evi ve açılarıyla ele alan uzun bir okuma". Doğru bir cümle ama
 * kimseye ait değil; ziyaretçi kendi haritasına bakarken okuduğu şey bir ürün
 * tarifi oluyor ve tarifeler satmıyor.
 *
 * Buradaki kancalar o kişinin **gerçekten ekranda gördüğü** yerleşimleri
 * kullanıyor: "Satürn 10. evinde — bu dönem hangi kararı ertelemen gerektiği."
 * Fark, aynı şeyi söylemekle o kişiye söylemek arasındaki fark.
 *
 * İki kural, ikisi de pazarlamadan önce geliyor:
 *
 *  1. **Her kanca raporda gerçekten karşılığı olan bir şeyi söylüyor.** Rapor
 *     içeriği `NatalReportOffer` içindeki listede yazılı: on gezegen, yükselen
 *     ve tepe noktası, en sıkı beş açı, element dengesi, Satürn-Jüpiter
 *     dönemi. Kancalar bu beş başlığın dışına çıkmıyor. Satmayan bir söz
 *     vermek, satan bir söz vermekten pahalı.
 *  2. **Korku satılmıyor.** "Başına şu gelecek" demiyoruz; "şunu nerede
 *     zorlanıyorsun" diyoruz. Astrolojide korku pazarlaması kolay ve kısa
 *     vadede işe yarıyor, ama geri gelen müşteriyi yok ediyor.
 *
 * Seçim haritaya bağlı ve rastgele değil: aynı harita her zaman aynı kancaları
 * veriyor, sayfa yenilendiğinde metin değişmiyor.
 */

export type OfferHook = {
  /** Kancanın dayandığı yerleşim — "Satürn · Oğlak · 10. ev" gibi. */
  yerlesim: string;
  /** Ziyaretçinin okuyacağı cümle. */
  soru: string;
};

function planetOf(chart: NatalChart, key: PlanetKey) {
  return chart.planets.find((planet) => planet.planet === key) ?? null;
}

/** "Satürn · Oğlak" ya da doğum saati varsa "Satürn · Oğlak · 10. ev". */
function etiket(chart: NatalChart, key: PlanetKey): string {
  const planet = planetOf(chart, key);
  if (!planet) return planetNameTr[key];
  const parcalar = [planetNameTr[key], signNameTr[planet.sign]];
  if (chart.hasBirthTime && planet.house > 0) parcalar.push(`${planet.house}. ev`);
  return parcalar.join(" · ");
}

/**
 * Gezegen bazlı kancalar.
 *
 * Her biri o gezegenin klasik anlamına dayanıyor ve raporun o gezegen için
 * yazdığı bölüme işaret ediyor. Ev bilgisi varsa cümle oraya bağlanıyor —
 * "para ve öz değer" gibi somut bir alan, "ikinci ev" demekten çok daha fazla
 * şey söylüyor.
 */
const KANCALAR: Partial<Record<PlanetKey, (evAnlami: string | null) => string>> = {
  saturn: (ev) =>
    ev
      ? `Satürn'ün ${ev} alanında ne zamandır seni sınadığı ve bu dönem hangi kararı ertelemen, hangisini artık vermen gerektiği.`
      : "Satürn'ün hayatının hangi alanında seni sınadığı ve bu dönem hangi kararı ertelemen gerektiği.",
  moon: (ev) =>
    ev
      ? `Ay'ın ${ev} alanına düşmesi: kimseye söylemediğin ihtiyacın ve baskı altındayken ilk yaptığın şey.`
      : "Ay burcunun anlattığı şey: kimseye söylemediğin ihtiyacın ve baskı altındayken ilk yaptığın şey.",
  venus: (ev) =>
    ev
      ? `Venüs'ün ${ev} alanında olması: ilişkilerde neden aynı kalıba geri döndüğün ve neye "evet" dediğinde pişman olduğun.`
      : "Venüs'ün anlattığı şey: ilişkilerde neden aynı kalıba geri döndüğün ve neye \"evet\" dediğinde pişman olduğun.",
  mars: (ev) =>
    ev
      ? `Mars'ın ${ev} alanında olması: enerjini nereye harcadığın ve öfkenin gerçekte neye tepki verdiği.`
      : "Mars'ın anlattığı şey: enerjini nereye harcadığın ve öfkenin gerçekte neye tepki verdiği.",
  mercury: (ev) =>
    ev
      ? `Merkür'ün ${ev} alanında olması: anlatırken neden anlaşılmadığını hissettiğin ve nasıl anlatınca anlaşıldığın.`
      : "Merkür'ün anlattığı şey: anlatırken neden anlaşılmadığını hissettiğin ve nasıl anlatınca anlaşıldığın.",
  jupiter: (ev) =>
    ev
      ? `Jüpiter'in ${ev} alanında olması: önümüzdeki dönem hangi kapının kendiliğinden açıldığı ve neyi zorlamanın gereksiz olduğu.`
      : "Jüpiter'in anlattığı şey: önümüzdeki dönem hangi kapının açıldığı ve neyi zorlamanın gereksiz olduğu.",
  sun: (ev) =>
    ev
      ? `Güneş'in ${ev} alanında olması: enerjini gerçekten neyin doldurduğu — güneş burcu yorumlarının hiç değinmediği kısım.`
      : "Güneş burcunun ötesi: enerjini gerçekten neyin doldurduğu.",
};

/** Gezegenlerin hangi sırayla denendiği — en çok merak edilen önce. */
const SIRA: PlanetKey[] = ["saturn", "venus", "moon", "jupiter", "mars", "mercury", "sun"];

/**
 * Doğum saati bilinen haritalarda kariyer kancası: tepe noktası.
 *
 * Ayrı duruyor çünkü gezegen değil ve yalnızca saat girildiyse hesaplanıyor.
 * Kariyer, ücretli raporun en çok sorulan başlığı.
 */
function tepeNoktasiKancasi(chart: NatalChart): OfferHook | null {
  if (!chart.hasBirthTime) return null;
  const burc = signNameTr[chart.midheaven.sign];
  return {
    yerlesim: `Tepe noktası · ${burc}`,
    soru: `Tepe noktan ${burc}: insanların seni ne için hatırladığı ve kariyerinde asıl yolunun nereye çıktığı.`,
  };
}

/** Doğum saati yoksa: eksik olanı satmak yerine, var olanı anlatmak. */
const SAATSIZ_KANCA: OfferHook = {
  yerlesim: "Doğum saati olmadan",
  soru:
    "Doğum saatin olmadan da gezegenlerin burçları ve birbirleriyle açıları okunabiliyor; " +
    "rapor bu bölümü saat gerektiren kısımları uydurmadan yazıyor.",
};

/**
 * Teklif kartında gösterilecek kancalar.
 *
 * En fazla dört tane: beşincisi listeye dönüşüyor ve liste okunmuyor.
 */
export function buildOfferHooks(chart: NatalChart, limit = 4): OfferHook[] {
  const hooks: OfferHook[] = [];

  const tepe = tepeNoktasiKancasi(chart);
  if (tepe) hooks.push(tepe);

  // Aynı ev anlamı ikinci kez kullanılmıyor. Gerçek bir haritada iki gezegen
  // sık sık aynı eve düşüyor ve o zaman kart "kariyer ve toplumsal görünürlük
  // alanında… kariyer ve toplumsal görünürlük alanında…" diye tekrar ediyor;
  // tekrar, metnin şablondan çıktığını gösteren en görünür işaret.
  const kullanilanEvler = new Set<string>();

  for (const key of SIRA) {
    if (hooks.length >= limit) break;
    const planet = planetOf(chart, key);
    const yaz = KANCALAR[key];
    if (!planet || !yaz) continue;

    const evAnlami =
      chart.hasBirthTime && planet.house > 0 ? houseMeaningTr[planet.house] ?? null : null;
    if (evAnlami && kullanilanEvler.has(evAnlami)) continue;
    if (evAnlami) kullanilanEvler.add(evAnlami);

    hooks.push({ yerlesim: etiket(chart, key), soru: yaz(evAnlami) });
  }

  if (!chart.hasBirthTime && hooks.length < limit) hooks.push(SAATSIZ_KANCA);

  return hooks.slice(0, limit);
}

/**
 * Kartın üstündeki tek cümlelik giriş — bu da haritaya bağlı.
 *
 * Ekrandaki tabloyu ziyaretçi zaten görüyor; buradaki cümle o tablonun neyi
 * söylemediğini söylüyor. Satışın tamamı bu cümlede: eksik olan bilgi değil,
 * bilginin ne anlama geldiği.
 */
export function buildOfferLede(chart: NatalChart): string {
  const gunes = planetOf(chart, "sun");
  const ay = planetOf(chart, "moon");
  const gunesAd = gunes ? signNameTr[gunes.sign] : "";
  const ayAd = ay ? signNameTr[ay.sign] : "";

  if (gunes && ay && gunes.sign !== ay.sign) {
    return (
      `Yukarıdaki tablo Güneş'inin ${gunesAd}, Ay'ının ${ayAd} olduğunu söylüyor. ` +
      "Detaylı rapor ikisinin aynı kişide nasıl çatıştığını, hangi durumda hangisinin " +
      "devraldığını yazıyor — tablonun söylemediği kısım bu."
    );
  }
  if (gunes && ay) {
    return (
      `Güneş'in de Ay'ın da ${gunesAd} burcunda — haritalarda seyrek görülen bir yoğunlaşma. ` +
      "Detaylı rapor bunun günlük hayatta neye benzediğini ve nerede seni zorladığını yazıyor."
    );
  }
  return (
    "Yukarıdaki tablo haritanın iskeletini veriyor. Detaylı rapor, bu yerleşimlerin " +
    "birbiriyle konuştuğunda ne anlama geldiğini yazıyor."
  );
}
