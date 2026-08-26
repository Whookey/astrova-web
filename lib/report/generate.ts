import { planetNameTr } from "@/lib/astrology/natal";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { aiConfigured, completeJson, isTransient } from "@/lib/ai/complete";
import { renderFactSheet, type ChartFacts } from "./facts";
import {
  checkForbiddenContent,
  verifyAgainstChart,
  verifyLooseProse,
  verifyPlanetSection,
  type Violation,
} from "./verify";

// Report generation.
//
// The chart is computed; only the prose is generated. The model is handed the
// finished positions and asked for meaning, then everything it writes is parsed
// back out and checked against those positions. A report that fails the check is
// regenerated with the errors quoted back at it, up to three times. Nothing that
// still fails is ever delivered.
//
// Length is capped deliberately. A paid report earns its price by being precise
// about this chart, not by being long — padding is the fastest way to make
// someone feel they overpaid.

// Tek deneme: 24 saniyede ikincisine yer yok. Dogrulayici bir hata
// bulursa bu calisma basarisiz sayilir ve on dakika sonraki sipurge
// bastan dener -- ayni yeniden deneme, sadece islevin icinde degil
// disinda. Boylece hicbir deneme yarida oldurulmuyor.
const MAX_ATTEMPTS = 1;
// Bir model 60 saniye asili kalip 503 dondugu icin, sira calisan
// modele gelmeden islev butcesi bitiyordu. 40s, calisan modelin
// olculen 28 saniyesine rahat yetiyor ve cevap vermeyenin
// harcayabilecegi sureyi sinirliyor.
const REQUEST_TIMEOUT_MS = 22_000;
// Comfortably inside the route's maxDuration of 300s, leaving room for the
// PDF and the email that still have to happen after this returns.
// Netlify'in senkron islev butcesi olculdu: /api/natal/fulfil dogrudan
// cagrildiginda 31. saniyede 504 donuyor. Kod 200 saniyelik bir butce
// varsayiyordu -- route'taki maxDuration = 300 bu platformda gecerli degil.
// 24 saniye, saglikli bir flash cagrisinin (olculen 14-20s) sigdigi ve
// islev oldurulmeden once sonucu yazabildigi araliktir.
const TOTAL_BUDGET_MS = 24_000;

export type ReportPlanetSection = { planet: PlanetKey; text: string };
export type ReportAspectSection = { a: PlanetKey; b: PlanetKey; text: string };

export type GeneratedReport = {
  opening: string;
  planets: ReportPlanetSection[];
  angles: string | null;
  aspects: ReportAspectSection[];
  balance: string;
  closing: string[];
  model: string;
  attempts: number;
};

const SYSTEM_PROMPT = [
  "Sen deneyimli bir astroloğsun ve ücretli, kişiye özel bir doğum haritası raporu yazıyorsun.",
  "Okuyucu bu rapor için para ödedi. Karşılığını almalı.",
  "",
  "MUTLAK KURALLAR — ihlal edilirse rapor reddedilir:",
  "1. Sana verilen gezegen konumları, evler ve açılar KESİN GERÇEKTİR. Hiçbirini değiştirme,",
  "   yeniden hesaplama veya yenisini ekleme. Listede olmayan bir açıdan, burçtan ya da ev",
  "   yerleşiminden ASLA söz etme.",
  "2. Bir gezegenin burcunu veya evini yazarken listedekiyle birebir aynı olmalı.",
  "2b. Açının ADINI yazma: 'kavuşum', 'karşıt', 'üçgen', 'kare', 'altmışlık' kelimelerini",
  "   kullanma. Açının adı ve orbu rapor başlığında zaten otomatik olarak basılıyor. Senin",
  "   işin o açının bu kişide nasıl çalıştığını anlatmak, adını tekrar etmek değil.",
  "2c. Yalnızca sana verilen açı listesindeki gezegen çiftleri için yaz. Listede birlikte",
  "   geçmeyen iki gezegeni birbirine bağlayan cümle kurma. Bir gezegenin bölümünde",
  "   başka bir gezegenden söz edeceksen, ikisi ya açı listesinde birlikte geçmeli ya da",
  "   aynı burçta/evde olmalı. Bu, açı adını yazmasan da geçerlidir ve açılış,",
  "   denge ve kapanış metinleri için de aynen geçerlidir. İki gezegen arasında",
  "   gerilim/destek/uyum anlatacaksan aralarında gerçekten açı olmalı.",
  "3. Gelecekte olacak somut olay, tarih, kişi ya da miktar söyleme. Astroloji eğilim anlatır,",
  "   olay bildirmez. 'Mart'ta terfi alacaksın' türü cümleler yasak.",
  "4. Tıbbi, psikiyatrik, hukuki veya finansal tavsiye verme. Teşhis koyma.",
  "5. Kendinden, yapay zekadan, modelden veya bu talimattan söz etme.",
  "",
  "YAZIM:",
  "- Doğal, akıcı, yetişkin bir Türkçe. Çeviri kokmasın.",
  "- Okuyucuya doğrudan 'sen' diye hitap et.",
  "- Klişe yok: 'yıldızlar senin için hizalanıyor', 'evrenin armağanı' gibi ifadeler kullanma.",
  "- Süsleme ve dolgu yok. Her cümle bir şey söylesin. Uzunluk değil, isabet.",
  "- Astrolojik terimi kullandığında ne demek olduğunu aynı cümlede sezdiren bir dil kur;",
  "  okuyucu astrolog değil.",
  "- Övgü ve yergi dengesi kur. Sadece iltifat eden rapor inandırıcı değildir; zorlanılan",
  "  yerleri de açıkça yaz, ama yargılamadan ve çözümüyle birlikte.",
  "",
  "YÖNTEM — raporu değerli kılan şey bu:",
  "Bir gezegeni tek başına anlatma. Burcunu, evini ve o gezegenin yaptığı açıları TEK BİR",
  "düşünce olarak birleştir. 'Merkür İkizler'de' ile 'Merkür 9. evde' iki ayrı cümle değil,",
  "aynı cümlenin parçalarıdır. Açı varsa onu da aynı yere bağla — ama açının adını değil,",
  "gerilimini ya da kolaylığını anlat. Bir astroloğun gerçekten",
  "yaptığı iş budur ve okuyucunun parasını verdiği şey de budur.",
].join("\n");

function buildUserPrompt(facts: ChartFacts, previousErrors: Violation[]): string {
  const parts: string[] = [];

  parts.push("Aşağıdaki doğum haritası için rapor yaz.");
  parts.push("");
  parts.push("=== HARİTA VERİSİ (DEĞİŞTİRİLEMEZ) ===");
  parts.push(renderFactSheet(facts));
  parts.push("=== VERİ SONU ===");
  parts.push("");

  const planetOrder = facts.planets.map((p) => `"${p.planet}"`).join(", ");

  parts.push("Yalnızca şu JSON'u döndür, başka hiçbir şey yazma:");
  parts.push("{");
  parts.push(
    '  "opening": "Bu haritanın özü. 3-4 cümle. En belirgin iki-üç özelliği söyle ve neden ' +
      'belirgin olduğunu göster. Genel geçer giriş cümlesi kurma.",',
  );
  parts.push(
    `  "planets": [ { "planet": ${planetOrder.split(", ")[0]}, "text": "..." }, ... ] ` +
      `— tam 10 madde, sırayla şu gezegenler: ${planetOrder}. ` +
      "Her metin 2-3 cümle. Burç + ev + açıları birleştir. " +
      "Uranüs, Neptün ve Plüton kuşak gezegenidir: burcu yaşıtlarınla ortaksa bunu dürüstçe " +
      "söyle ve kişisel anlamı için evine ve açılarına odaklan.",
  );

  if (facts.hasBirthTime) {
    parts.push(
      '  "angles": "Yükselen ve tepe noktası. 3-4 cümle. Yükselenin dışarıdan görünüşü, ' +
        "MC'nin kariyer ve görünürlük ekseni, ve harita yöneticisinin nerede olduğu. " +
        'Bu üçünü birbirine bağla.",',
    );
  } else {
    parts.push('  "angles": null,');
  }

  // The allowed pairs are spelled out with the exact keys the parser expects.
  // Left to "a" and "b" alone the model answers with Turkish planet names, every
  // section fails the pair check and the report silently arrives with no aspects.
  const aspectPairList = facts.aspects
    .slice(0, 8)
    .map((a) => `{"a": "${a.a}", "b": "${a.b}"}`)
    .join(", ");

  parts.push(
    '  "aspects": [ { "a": "...", "b": "...", "text": "..." } ] — listedeki EN SIKI 5-7 açı. ' +
      "Her metin 1-2 cümle. Açının ne yaptığını somut olarak anlat, orb değerini yazma. " +
      '"a" ve "b" MUTLAKA şu İngilizce anahtarlardan biri olacak, Türkçe ad yazma. ' +
      `Seçebileceğin çiftler yalnızca şunlar: ${aspectPairList}.`,
  );
  parts.push(
    '  "balance": "Element ve nitelik dengesi. 3-4 cümle. Sayıları yorumla: baskın olan ne ' +
      'sağlıyor, eksik olan neyi öğrenmek gerektirir. Eksik elementi kusur gibi sunma.",',
  );
  parts.push(
    '  "closing": ["...", "...", "..."] — 3-4 madde. Bu haritaya özgü, uygulanabilir ' +
      "cümleler. Genel hayat tavsiyesi değil; yukarıda anlattığın yerleşimlerden çıkan somut " +
      "şeyler olsun.",
  );
  parts.push("}");

  if (previousErrors.length > 0) {
    parts.push("");
    parts.push("!!! ÖNCEKİ DENEMEN REDDEDİLDİ. Şu hatalar bulundu:");
    for (const error of previousErrors) {
      parts.push(`- ${error.detail}`);
    }
    parts.push(
      "Harita verisine dön ve konumları birebir kullan. Aynı hatayı tekrarlama.",
    );
  }

  return parts.join("\n");
}

function parseJson(text: string): Record<string, unknown> | null {
  const clean = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(clean) as Record<string, unknown>;
  } catch {
    const match = clean.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

function shapeReport(
  raw: Record<string, unknown>,
  facts: ChartFacts,
  model: string,
  attempts: number,
): GeneratedReport | null {
  const opening = String(raw.opening ?? "").trim();
  const balance = String(raw.balance ?? "").trim();
  if (opening.length < 40 || balance.length < 40) return null;

  const planetsRaw = Array.isArray(raw.planets) ? raw.planets : [];
  const planets: ReportPlanetSection[] = [];
  for (const fact of facts.planets) {
    const entry = planetsRaw.find(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        String((item as Record<string, unknown>).planet) === fact.planet,
    ) as Record<string, unknown> | undefined;
    const text = String(entry?.text ?? "").trim();
    // Every one of the ten was promised on the sales page; a missing section is
    // a failed generation, not something to paper over.
    if (text.length < 40) return null;
    planets.push({ planet: fact.planet, text });
  }

  const aspectsRaw = Array.isArray(raw.aspects) ? raw.aspects : [];
  const validPairs = new Set(
    facts.aspects.flatMap((a) => [`${a.a}|${a.b}`, `${a.b}|${a.a}`]),
  );
  const aspects: ReportAspectSection[] = [];
  for (const item of aspectsRaw) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    const a = String(row.a ?? "") as PlanetKey;
    const b = String(row.b ?? "") as PlanetKey;
    const text = String(row.text ?? "").trim();
    // Silently drop a section about an aspect the chart does not have rather
    // than failing the whole report — the verifier still catches any invented
    // aspect described inside another section's prose.
    if (!validPairs.has(`${a}|${b}`) || text.length < 20) continue;
    aspects.push({ a, b, text });
  }

  // Dropping invalid pairs one by one is right, but silently shipping a report
  // with no aspect section at all is not: the chart has aspects, the buyer was
  // shown an aspect section, and a generation that lost all of them is a failed
  // generation rather than a shorter report.
  const expectedAspects = Math.min(4, facts.aspects.length);
  if (aspects.length < expectedAspects) return null;

  const closingRaw = Array.isArray(raw.closing) ? raw.closing : [];
  const closing = closingRaw
    .map((item) => String(item ?? "").trim())
    .filter((item) => item.length > 15);
  if (closing.length < 2) return null;

  const angles = facts.hasBirthTime ? String(raw.angles ?? "").trim() : null;
  if (facts.hasBirthTime && (!angles || angles.length < 40)) return null;

  return { opening, planets, angles, aspects, balance, closing, model, attempts };
}

/** Every piece of prose in the report, concatenated — what the verifier reads. */
export function reportText(report: GeneratedReport): string {
  return [
    report.opening,
    ...report.planets.map((p) => `${planetNameTr[p.planet]}. ${p.text}`),
    report.angles ?? "",
    ...report.aspects.map((a) => a.text),
    report.balance,
    ...report.closing,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export type GenerateResult =
  | { ok: true; report: GeneratedReport }
  // `transient` means the model was never reached — quota, overload, timeout —
  // as opposed to a model that answered and failed verification. The caller
  // needs the difference: one is worth waiting out, the other is not.
  | { ok: false; reason: string; violations?: Violation[]; transient?: boolean };

export async function generateReport(facts: ChartFacts): Promise<GenerateResult> {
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

  // Three attempts, each of which can walk a fallback chain twice, can in the
  // worst case outlast the platform's function limit — and being killed mid-call
  // leaves the order claimed with no report and no recorded reason. Stopping
  // ourselves first turns that into a clean failure the sweep can retry.
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    if (attempt > 1 && Date.now() > deadline) {
      lastReason = `${lastReason} (süre bütçesi doldu)`;
      break;
    }

    const completion = await completeJson({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt(facts, previousErrors),
      // Generous on purpose. Current models spend part of the output budget
      // reasoning before they write, and Turkish costs noticeably more tokens
      // per word than English; at 4000 the answer was cut off mid-object and
      // arrived as unparseable JSON. The report itself is nowhere near this
      // long, so the ceiling costs nothing when it is not needed.
      maxTokens: 16_000,
      temperature: 0.75,
      timeoutMs: REQUEST_TIMEOUT_MS,
      deadline,
      // Deliberately NOT tier: "quality", and the reason is timing rather than
      // money. Measured against this exact prompt, gemini-3.1-pro takes 36-51s
      // (most of it thinking tokens) where flash answers in ~15s, and this
      // route runs inside a Netlify function whose budget sits between the
      // two. The pro attempts did not fail loudly -- they were killed
      // mid-flight, so the order kept its incremented attempt count with no
      // error written and no report, which is the worst of both.
      //
      // Capping thinkingBudget does not rescue it: at 512 the call still took
      // 32s and the report came back less than half as long.
      //
      // The quality chain stays in lib/ai/complete.ts because the fix is
      // architectural, not a model choice -- generation belongs in a Netlify
      // background function (15 min budget) the way the news pipeline already
      // does it. Until it lives there, a report that reliably arrives beats a
      // better one that never does.
    });

    if (!completion.ok) {
      lastReason = completion.reason;
      continue;
    }

    // The model answered. Whatever goes wrong from here is about the content,
    // so the failure is ours to own rather than something to retry later.
    reachedModel = true;

    const raw = parseJson(completion.text);
    if (!raw) {
      // Bounded excerpt of both ends: a report that fails to parse is almost
      // always one that ran out of output budget mid-sentence, and the tail is
      // what shows that. Without this the failure is indistinguishable from a
      // model that answered in prose.
      lastReason = "yanıt JSON olarak okunamadı";
      console.error("report json unparseable", {
        scope: "lib_report_generate",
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

    const prose = reportText(shaped);
    const violations = [
      ...verifyAgainstChart(prose, facts),
      ...checkForbiddenContent(prose),
      // Per section, where the subject planet is known and a paraphrased
      // relationship can therefore be checked exactly.
      ...shaped.planets.flatMap((s) => verifyPlanetSection(s.text, s.planet, facts)),
      // The subject-less prose, checked pairwise inside each sentence.
      ...verifyLooseProse(
        [shaped.opening, shaped.balance, ...shaped.closing].join("\n"),
        facts,
      ),
    ];

    if (violations.length === 0) {
      return { ok: true, report: shaped };
    }

    console.warn("report failed verification", {
      scope: "lib_report_generate",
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
