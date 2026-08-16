import { planetNameTr } from "@/lib/astrology/natal";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { openaiApiKey } from "@/lib/config/env";
import { renderFactSheet, type ChartFacts } from "./facts";
import { checkForbiddenContent, verifyAgainstChart, type Violation } from "./verify";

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

const MODELS = ["gpt-4.1", "gpt-4.1-mini", "gpt-4o-mini"];
const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 90_000;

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
  "aynı cümlenin parçalarıdır. Açı varsa onu da aynı yere bağla. Bir astroloğun gerçekten",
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

  parts.push(
    '  "aspects": [ { "a": "...", "b": "...", "text": "..." } ] — listedeki EN SIKI 5-7 açı. ' +
      "Her metin 1-2 cümle. Açının ne yaptığını somut olarak anlat, orb değerini yazma.",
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

async function callModel(model: string, system: string, user: string): Promise<string | null> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.75,
      max_tokens: 4000,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("report model call failed", {
      scope: "lib_report_generate",
      model,
      status: response.status,
      detail: detail.slice(0, 200),
    });
    return null;
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? null;
}

export type GenerateResult =
  | { ok: true; report: GeneratedReport }
  | { ok: false; reason: string; violations?: Violation[] };

export async function generateReport(facts: ChartFacts): Promise<GenerateResult> {
  if (!openaiApiKey) {
    return { ok: false, reason: "OPENAI_API_KEY tanımlı değil" };
  }

  let previousErrors: Violation[] = [];
  let lastReason = "bilinmeyen hata";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const user = buildUserPrompt(facts, previousErrors);

    for (const model of MODELS) {
      let content: string | null = null;
      try {
        content = await callModel(model, SYSTEM_PROMPT, user);
      } catch (error) {
        lastReason = error instanceof Error ? error.message : "istek başarısız";
        continue;
      }
      if (!content) {
        lastReason = `${model} yanıt vermedi`;
        continue;
      }

      const raw = parseJson(content);
      if (!raw) {
        lastReason = "yanıt JSON olarak okunamadı";
        continue;
      }

      const shaped = shapeReport(raw, facts, model, attempt);
      if (!shaped) {
        lastReason = "rapor eksik bölümlerle döndü";
        continue;
      }

      const prose = reportText(shaped);
      const violations = [
        ...verifyAgainstChart(prose, facts),
        ...checkForbiddenContent(prose),
      ];

      if (violations.length === 0) {
        return { ok: true, report: shaped };
      }

      console.warn("report failed verification", {
        scope: "lib_report_generate",
        attempt,
        model,
        violations: violations.map((v) => `${v.kind}: ${v.detail}`).slice(0, 6),
      });
      previousErrors = violations.slice(0, 8);
      lastReason = `doğrulama başarısız (${violations.length} hata)`;
      break;
    }
  }

  return { ok: false, reason: lastReason, violations: previousErrors };
}
