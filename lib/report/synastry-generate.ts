import { planetNameTr } from "@/lib/astrology/natal";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { aiConfigured, completeJson, isTransient } from "@/lib/ai/complete";
import { parseJsonObject } from "@/lib/ai/json";
import { renderSynastryFactSheet, type SynastryFacts } from "./synastry-facts";
import { checkForbiddenContent, type Violation } from "./verify";
import { verifySynastry } from "./synastry-verify";

// İlişki raporunun üretimi.
//
// Doğum haritası raporuyla aynı iskelet, aynı gerekçelerle: iki harita da
// hesaplanmış hâlde modele veriliyor, model yalnızca anlam yazıyor, yazdığı
// her şey tekrar ayrıştırılıp hesaplanan haritalara karşı denetleniyor.
// Denetimden geçmeyen rapor teslim edilmiyor.
//
// Bölümler bilerek isimlendirilmiş: "duygusal ihtiyaçlar", "çekim",
// "iletişim", "sürtünme", "uzun vade". Bir ilişki raporunu satın alan kişi
// gezegen listesi değil bu beş sorunun cevabını arıyor ve bölüm başlıkları
// da ürünün ne olduğunu satış sayfasında anlatılabilir kılıyor.

const MAX_ATTEMPTS = 1;
const REQUEST_TIMEOUT_MS = 22_000;
const TOTAL_BUDGET_MS = 24_000;

export type SynastryDynamic = { a: PlanetKey; b: PlanetKey; text: string };

export type SynastryReport = {
  opening: string;
  dynamics: SynastryDynamic[];
  emotional: string;
  attraction: string;
  communication: string;
  friction: string;
  longTerm: string;
  advice: string[];
  model: string;
  attempts: number;
};

const SYSTEM_PROMPT = [
  "Sen deneyimli bir astroloğsun ve iki kişinin haritasını karşılaştıran, ücretli bir",
  "ilişki raporu yazıyorsun. Rapor bu iki kişi için parayla satın alındı.",
  "",
  "MUTLAK KURALLAR — ihlal edilirse rapor reddedilir:",
  "1. Sana verilen gezegen konumları ve aralarındaki açılar KESİN GERÇEKTİR. Hiçbirini",
  "   değiştirme, yeniden hesaplama veya yenisini ekleme. Listede olmayan bir açıdan,",
  "   burçtan ya da ev yerleşiminden ASLA söz etme.",
  "2. Bir gezegenden söz ederken KİMİN gezegeni olduğunu her seferinde yaz. 'Venüs",
  "   Boğa'da' değil, 'Ayşe'nin Venüs'ü Boğa'da'. İki harita var; sahipsiz cümle",
  "   denetlenemez ve reddedilir.",
  "3. Açının ADINI yazma: 'kavuşum', 'karşıt', 'üçgen', 'kare', 'altmışlık' kelimelerini",
  "   kullanma. Açının adı ve orbu başlıkta zaten basılıyor. Senin işin o temasın bu",
  "   ilişkide nasıl çalıştığını anlatmak.",
  "4. İki gezegen arasında bir etki anlatacaksan (destekliyor, zorluyor, besliyor,",
  "   gerilim yaratıyor) aralarında gerçekten açı olmalı. Yoksa o cümleyi kurma.",
  "5. Gelecekte olacak somut olay, tarih, ayrılık, evlilik ya da çocuk bildirme.",
  "   'Bu ilişki yürümez' veya 'bu kişiyle evleneceksin' türü cümleler yasak.",
  "6. Tıbbi, psikiyatrik, hukuki veya finansal tavsiye verme.",
  "7. Kendinden, yapay zekadan, modelden veya bu talimattan söz etme.",
  "",
  "YAZIM:",
  "- Doğal, akıcı, yetişkin bir Türkçe. Çeviri kokmasın.",
  "- İki kişiden de adıyla söz et. 'Sen' deme: raporu hangisinin okuduğunu bilmiyorsun.",
  "- Klişe yok: 'ruh eşi', 'yıldızlar sizi buluşturdu', 'kaderin cilvesi' gibi ifadeler",
  "  kullanma.",
  "- Süsleme ve dolgu yok. Her cümle bir şey söylesin.",
  "- Astrolojik terimi kullandığında ne demek olduğunu aynı cümlede sezdir; okuyucu",
  "  astrolog değil.",
  "",
  "DÜRÜSTLÜK — raporu değerli kılan şey bu:",
  "Bir ilişki raporu yalnızca iyi haber veriyorsa hiçbir işe yaramaz ve okuyan da bunu",
  "anlar. Zorlanılan yerleri açıkça yaz: neyin sürtüştüğünü, hangi ihtiyacın",
  "karşılanmadığını, tekrar eden tartışmanın haritadaki karşılığını. Ama hiçbirini",
  "kader gibi sunma — bir açı bir eğilimdir, bilinince yönetilebilir. Her zorluğu",
  "'bununla ne yapılır' ile birlikte yaz.",
  "İki kişiyi kıyaslayıp birini haklı çıkarma. Rapor taraf tutmaz.",
].join("\n");

function buildUserPrompt(facts: SynastryFacts, previousErrors: Violation[]): string {
  const parts: string[] = [];
  const aName = facts.a.name;
  const bName = facts.b.name;

  parts.push(`${aName} ile ${bName} için ilişki raporu yaz.`);
  parts.push("");
  parts.push("=== HARİTA VERİSİ (DEĞİŞTİRİLEMEZ) ===");
  parts.push(renderSynastryFactSheet(facts));
  parts.push("=== VERİ SONU ===");
  parts.push("");

  const pairList = facts.aspects
    .map((aspect) => `{"a": "${aspect.a}", "b": "${aspect.b}"}`)
    .join(", ");

  parts.push("Yalnızca şu JSON'u döndür, başka hiçbir şey yazma:");
  parts.push("{");
  parts.push(
    '  "opening": "Bu ilişkinin özü. 4-5 cümle. En belirgin iki-üç temayı söyle ve neden ' +
      'belirgin olduğunu göster. Genel geçer giriş cümlesi kurma.",',
  );
  parts.push(
    '  "dynamics": [ { "a": "...", "b": "...", "text": "..." } ] — yukarıdaki açı ' +
      'listesinden 5-7 tanesi. "a" birinci kişinin, "b" ikinci kişinin gezegeni ve ' +
      "MUTLAKA şu İngilizce anahtarlardan olacak, Türkçe ad yazma. " +
      `Seçebileceğin çiftler yalnızca şunlar: ${pairList || "(liste boş — bu alanı boş dizi bırak)"}. ` +
      "Her metin 2-3 cümle: bu temas ilişkide günlük hayatta nasıl görünüyor?",
  );
  parts.push(
    `  "emotional": "Duygusal ihtiyaçlar. 4-5 cümle. ${aName} ile ${bName} güvende ` +
      'hissetmek için ne istiyor, biri diğerinin ihtiyacını doğal olarak karşılıyor mu, ' +
      'nerede birbirini ıskalıyorlar? Ay konumlarından ve varsa Ay açılarından yürü.",',
  );
  parts.push(
    '  "attraction": "Çekim ve arzu. 4-5 cümle. Venüs ve Mars yerleşimlerinden yürü: ' +
      'ne çekiyor, çekim neyle besleniyor, neyle söner?",',
  );
  parts.push(
    '  "communication": "İletişim. 3-4 cümle. Merkür yerleşimleri ve varsa açıları ' +
      'üzerinden: nasıl konuşuyorlar, tartışma nasıl büyüyor, ne işe yarıyor?",',
  );
  parts.push(
    '  "friction": "Sürtünme. 4-5 cümle. Zorlayan açılardan yürü. Tekrar eden ' +
      'anlaşmazlığın haritadaki karşılığını yaz ve her birini ne yapılabileceğiyle ' +
      'birlikte ver. Yumuşatma, ama kader gibi de sunma.",',
  );
  parts.push(
    '  "longTerm": "Uzun vade. 3-4 cümle. Satürn ve Jüpiter temasları varsa onlardan, ' +
      'yoksa element ve nitelik dengesinden yürü: bu bağı ne kalıcı kılar, ne yorar?",',
  );
  parts.push(
    '  "advice": ["...", "...", "..."] — 3-4 madde. Bu iki haritaya özgü, uygulanabilir ' +
      "cümleler. Genel ilişki tavsiyesi değil; yukarıda anlattığın yerleşimlerden çıkan " +
      "somut şeyler olsun.",
  );
  parts.push("}");

  if (previousErrors.length > 0) {
    parts.push("");
    parts.push("!!! ÖNCEKİ DENEMEN REDDEDİLDİ. Şu hatalar bulundu:");
    for (const error of previousErrors) {
      parts.push(`- ${error.detail}`);
    }
    parts.push("Harita verisine dön ve konumları birebir kullan. Aynı hatayı tekrarlama.");
  }

  return parts.join("\n");
}

const PROSE_FIELDS = [
  "emotional",
  "attraction",
  "communication",
  "friction",
  "longTerm",
] as const;

function shapeReport(
  raw: Record<string, unknown>,
  facts: SynastryFacts,
  model: string,
  attempts: number,
): SynastryReport | null {
  const opening = String(raw.opening ?? "").trim();
  if (opening.length < 60) return null;

  const prose: Record<string, string> = {};
  for (const field of PROSE_FIELDS) {
    const value = String(raw[field] ?? "").trim();
    // Beş bölümün hepsi satış sayfasında sayılıyor; eksik bölüm daha kısa bir
    // rapor değil, başarısız bir üretimdir.
    if (value.length < 60) return null;
    prose[field] = value;
  }

  const validPairs = new Set(facts.aspects.map((aspect) => `${aspect.a}|${aspect.b}`));
  const dynamicsRaw = Array.isArray(raw.dynamics) ? raw.dynamics : [];
  const dynamics: SynastryDynamic[] = [];
  const seen = new Set<string>();

  for (const item of dynamicsRaw) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    const a = String(row.a ?? "") as PlanetKey;
    const b = String(row.b ?? "") as PlanetKey;
    const text = String(row.text ?? "").trim();
    const key = `${a}|${b}`;
    if (!validPairs.has(key) || seen.has(key) || text.length < 30) continue;
    seen.add(key);
    dynamics.push({ a, b, text });
  }

  // Hesaplanan açı varsa rapor da onlardan söz etmeli. Açının hiç olmadığı bir
  // çift gerçekten olabilir — o zaman bölüm boş kalır ve bunu diğer bölümler
  // anlatır — ama sekiz açının hepsinin düşmesi başarısız bir üretimdir.
  const expected = Math.min(4, facts.aspects.length);
  if (dynamics.length < expected) return null;

  const adviceRaw = Array.isArray(raw.advice) ? raw.advice : [];
  const advice = adviceRaw
    .map((item) => String(item ?? "").trim())
    .filter((item) => item.length > 20);
  if (advice.length < 2) return null;

  return {
    opening,
    dynamics,
    emotional: prose.emotional,
    attraction: prose.attraction,
    communication: prose.communication,
    friction: prose.friction,
    longTerm: prose.longTerm,
    advice,
    model,
    attempts,
  };
}

/** Raporun bütün metni — doğrulayıcının okuduğu şey. */
export function synastryText(report: SynastryReport): string {
  return [
    report.opening,
    ...report.dynamics.map(
      (item) => `${planetNameTr[item.a]} – ${planetNameTr[item.b]}. ${item.text}`,
    ),
    report.emotional,
    report.attraction,
    report.communication,
    report.friction,
    report.longTerm,
    ...report.advice,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export type SynastryGenerateResult =
  | { ok: true; report: SynastryReport }
  | { ok: false; reason: string; violations?: Violation[]; transient?: boolean };

export async function generateSynastryReport(
  facts: SynastryFacts,
): Promise<SynastryGenerateResult> {
  if (!aiConfigured()) {
    return {
      ok: false,
      reason:
        "Yapay zeka anahtarı yok (ANTHROPIC_API_KEY, OPENAI_API_KEY veya GOOGLE_AI_API_KEY)",
    };
  }

  let previousErrors: Violation[] = [];
  let lastReason = "bilinmeyen hata";
  let reachedModel = false;
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    if (attempt > 1 && Date.now() > deadline) {
      lastReason = `${lastReason} (süre bütçesi doldu)`;
      break;
    }

    const completion = await completeJson({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt(facts, previousErrors),
      maxTokens: 16_000,
      temperature: 0.75,
      timeoutMs: REQUEST_TIMEOUT_MS,
      deadline,
    });

    if (!completion.ok) {
      lastReason = completion.reason;
      continue;
    }

    reachedModel = true;

    const raw = parseJsonObject(completion.text);
    if (!raw) {
      lastReason = "yanıt JSON olarak okunamadı";
      console.error("synastry json unparseable", {
        scope: "lib_report_synastry",
        model: `${completion.provider}/${completion.model}`,
        length: completion.text.length,
        head: completion.text.slice(0, 160),
        tail: completion.text.slice(-160),
      });
      continue;
    }

    const modelLabel = `${completion.provider}/${completion.model}`;
    const shaped = shapeReport(raw, facts, modelLabel, attempt);
    if (!shaped) {
      lastReason = "rapor eksik bölümlerle döndü";
      continue;
    }

    const prose = synastryText(shaped);
    const violations = [...verifySynastry(prose, facts), ...checkForbiddenContent(prose)];

    if (violations.length === 0) {
      return { ok: true, report: shaped };
    }

    console.warn("synastry failed verification", {
      scope: "lib_report_synastry",
      attempt,
      model: modelLabel,
      violations: violations.map((v) => `${v.kind}: ${v.detail}`).slice(0, 6),
    });
    previousErrors = violations.slice(0, 8);
    lastReason = `doğrulama başarısız (${violations.length} hata)`;
  }

  return {
    ok: false,
    reason: lastReason,
    violations: previousErrors,
    transient: !reachedModel && isTransient(lastReason),
  };
}
