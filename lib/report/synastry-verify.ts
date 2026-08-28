import { planetNameTr } from "@/lib/astrology/natal";
import type { PlanetKey } from "@/lib/astrology/ephemeris";
import { signNameTr } from "@/lib/content/astro-basics";
import type { ZodiacSign } from "@/lib/domain/astrova";
import type { SynastryFacts } from "./synastry-facts";
import { properNounPattern, type Violation } from "./verify";

// Sinastri raporunun hesaplanan iki haritaya karşı mekanik denetimi.
//
// Doğum haritası doğrulayıcısıyla aynı gerekçe, bir zorlukla: burada her
// iddianın bir de sahibi var. "Venüs Boğa'da" cümlesi tek başına ne doğru ne
// yanlış — iki haritada iki farklı Venüs var. Bu yüzden denetim önce cümledeki
// gezegenin kime ait olduğunu çözüyor, sonra o kişinin haritasına bakıyor.
// Sahibi çözülemeyen bir iddia denetlenmiyor; olgu sayfası ve prompt modelden
// her satırda ismi tekrar etmesini istediği için bu boşluk pratikte kapanıyor,
// ama sessizce geçmek uydurma bir sahiplik uydurmaktan iyidir.
//
// Yanlış pozitif burada doğum haritasındakinden pahalı: rapor reddediliyor,
// model çağrısı boşa gidiyor ve ödemesini yapmış müşteri bir sonraki süpürgeyi
// bekliyor. Ölçülen üç kaynak da kapatıldı — isimlerin gezegen adlarını
// yutması, yükselen burcunun son gezegene yazılması, ve bir cümlede ikinci bir
// burcun hâlâ ilk gezegene bağlanması.

const SENTENCE_BREAK = /[.!?;\n]/;
/** Bir ismin sahipliği kaç karakter sonrasına kadar uzanır. */
const OWNER_WINDOW = 45;
/** Bir gezegenden sonra bir burç iddiası kaç karakter içinde onunla ilgilidir. */
const CLAIM_WINDOW = 45;
/** İki gezegen arasında etki anlatıldığını gösteren sözcüklerin arandığı pencere. */
const RELATION_WINDOW = 60;

// verify.ts'teki listeyle aynı gerekçe: açının adı başlıkta zaten basılıyor,
// metinde bir etki iddiası varsa arkasında gerçek bir açı olmalı.
const DYNAMIC_RELATION =
  /gerilim|zıtlaş|çatış|karşıtlık|sürtüşme|çeliş|bask[ıi](?!n)|zorla|destekle|güçlendir|kolaylaştır|besle|akış|uyum|ahenk|kavuş|birleşim|teması|bağ kur|çeker|tetikle|yumuşat/iu;

const PLANET_KEYS: PlanetKey[] = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
  "pluto",
];

const SIGN_KEYS: ZodiacSign[] = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
];

// Yükselen, tepe noktası ve harita yöneticisi. Bunlar gezegen değil ama
// arkalarından bir burç adı geliyor ve o burç son geçen gezegene ait değil.
// Ayrı bir belirteç olarak tanınmasalardı "Elif'in Ay'ı Kova'da, Aslan
// yükseleniyle" cümlesi Ay'ı Aslan'a yerleştirilmiş sayılıyordu.
const ANGLE_WORDS = /(?<![\p{L}])(yükselen(?:['’]?\p{L}{0,6})?|tepe noktası|MC|AS)(?![\p{L}])/gu;

type Owner = "a" | "b";

type Token =
  | { kind: "owner"; owner: Owner; index: number; end: number }
  | { kind: "planet"; planet: PlanetKey; index: number; end: number }
  | { kind: "sign"; sign: ZodiacSign; index: number; end: number }
  | { kind: "angle"; index: number; end: number }
  | { kind: "house"; house: number; index: number; end: number };

/**
 * İsimler birbirinden ayırt edilebiliyor mu.
 *
 * "Ali" ile "Ali Can" aynı metinde geçtiğinde ilk kalıp ikincisinin içinde de
 * eşleşir ve sahiplik çözümü sessizce yanlış cevap verir. Böyle bir durumda
 * denetimi yanlış yapmaktansa hiç yapmamak doğru: sipariş formu zaten iki
 * farklı ad istiyor, bu yalnızca son savunma.
 */
function namesAreDistinct(a: string, b: string) {
  const left = a.trim().toLocaleLowerCase("tr");
  const right = b.trim().toLocaleLowerCase("tr");
  if (left.length < 2 || right.length < 2) return false;
  if (left === right) return false;
  return !left.includes(right) && !right.includes(left);
}

function tokenize(text: string, facts: SynastryFacts): Token[] {
  const tokens: Token[] = [];

  // İsimler önce ve gezegenlerden öncelikli. "Ayşe" içindeki "Ay" gezegen
  // kalıbına uyuyor — ölçüldü, uydurma bir Güneş–Ay teması olarak raporlandı.
  // İsmin kapladığı aralığa düşen her gezegen/burç eşleşmesi bu yüzden
  // düşürülüyor: bir cümlede o harfler bir isim ise başka bir şey değildir.
  const ownerSpans: Array<[number, number]> = [];

  for (const [owner, name] of [
    ["a", facts.a.name],
    ["b", facts.b.name],
  ] as Array<[Owner, string]>) {
    // Yalnızca ilk ad üzerinden eşleştir: metin "Ayşe" diyecek, "Ayşe Yılmaz"
    // demeyecek, ama sipariş formuna tam ad girilmiş olabilir.
    const firstName = name.trim().split(/\s+/)[0];
    if (firstName.length < 2) continue;
    for (const match of text.matchAll(properNounPattern(firstName))) {
      const end = match.index + match[0].length;
      tokens.push({ kind: "owner", owner, index: match.index, end });
      ownerSpans.push([match.index, end]);
    }
  }

  const insideName = (start: number, end: number) =>
    ownerSpans.some(([from, to]) => start < to && end > from);

  for (const planet of PLANET_KEYS) {
    for (const match of text.matchAll(properNounPattern(planetNameTr[planet]))) {
      const end = match.index + match[0].length;
      if (insideName(match.index, end)) continue;
      tokens.push({ kind: "planet", planet, index: match.index, end });
    }
  }

  for (const sign of SIGN_KEYS) {
    for (const match of text.matchAll(properNounPattern(signNameTr[sign]))) {
      const end = match.index + match[0].length;
      if (insideName(match.index, end)) continue;
      tokens.push({ kind: "sign", sign, index: match.index, end });
    }
  }

  for (const match of text.matchAll(ANGLE_WORDS)) {
    tokens.push({ kind: "angle", index: match.index, end: match.index + match[0].length });
  }

  for (const match of text.matchAll(
    /(?<![\p{L}\d])(\d{1,2})\s*\.\s*ev(?:\p{L}{0,6})?(?![\p{L}])/gu,
  )) {
    tokens.push({
      kind: "house",
      house: Number(match[1]),
      index: match.index,
      end: match.index + match[0].length,
    });
  }

  return tokens.sort((left, right) => left.index - right.index || left.end - right.end);
}


/** Hata mesajına konan alıntı: modelin bir sonraki denemede düzeltebilmesi için. */
function excerpt(text: string, from: number, to: number) {
  const start = Math.max(0, from - 25);
  return text.slice(start, Math.min(text.length, to + 30)).replace(/\s+/g, " ").trim();
}

export function verifySynastry(text: string, facts: SynastryFacts): Violation[] {
  const violations: Violation[] = [];

  const attributable = namesAreDistinct(facts.a.name, facts.b.name);
  const tokens = tokenize(text, facts);

  const signOf: Record<Owner, Map<PlanetKey, ZodiacSign>> = {
    a: new Map(facts.a.facts.planets.map((p) => [p.planet, p.sign])),
    b: new Map(facts.b.facts.planets.map((p) => [p.planet, p.sign])),
  };
  const ascendantOf: Record<Owner, ZodiacSign | null> = {
    a: facts.a.facts.ascendant?.sign ?? null,
    b: facts.b.facts.ascendant?.sign ?? null,
  };
  const nameOf: Record<Owner, string> = { a: facts.a.name, b: facts.b.name };

  const broken = (from: number, to: number) =>
    from < to && SENTENCE_BREAK.test(text.slice(from, to));

  /**
   * Bir konumdaki ifadenin sahibi.
   *
   * En yakın önceki isim, pencere içinde ve arada cümle sonu yoksa. Sahiplik
   * her seferinde konumdan yeniden çözülüyor; tek bir "son isim" değişkeni
   * taşınsaydı "Zeynep'in ... ile Kerem'in ..." cümlesinde ikinci yarı hâlâ
   * Zeynep'e yazılırdı — ölçülen yanlış pozitiflerin çoğu buydu.
   */
  function ownerAt(index: number): Owner | null {
    if (!attributable) return null;
    let found: Owner | null = null;
    for (const token of tokens) {
      if (token.kind !== "owner") continue;
      if (token.end > index) break;
      if (index - token.end > OWNER_WINDOW) continue;
      if (broken(token.end, index)) continue;
      found = token.owner;
    }
    return found;
  }

  /**
   * Bir burç adının hangi gezegen ya da açı hakkında olduğu.
   *
   * İki yöne de bakılıyor ve yakın olan kazanıyor. Türkçe'nin doğal sırası
   * niteleyeni öne alıyor — "Oğlak'taki Merkür'ü" — ve yalnızca gezegenden
   * sonra burç arayan bir denetim bu cümleyi bir önceki gezegene yazıyordu:
   * "Zeynep'in Oğlak'taki Merkür'ü ile Kerem'in Başak'taki Mars'ı" cümlesinde
   * Başak, Merkür'ün burcu sanılıyor ve kusursuz bir rapor reddediliyordu.
   */
  function subjectFor(signIndex: number, signEnd: number) {
    let best: { token: Token; gap: number } | null = null;

    for (const token of tokens) {
      if (token.kind !== "planet" && token.kind !== "angle") continue;

      let gap: number;
      if (token.index >= signEnd) gap = token.index - signEnd;
      else if (token.end <= signIndex) gap = signIndex - token.end;
      else continue;

      if (gap > CLAIM_WINDOW) continue;
      const from = Math.min(token.end, signEnd);
      const to = Math.max(token.index, signIndex);
      if (broken(from, to)) continue;

      if (!best || gap < best.gap) best = { token, gap };
    }

    return best?.token ?? null;
  }

  // ── Burç iddiaları ────────────────────────────────────────────────────
  for (const token of tokens) {
    if (token.kind !== "sign") continue;

    const subject = subjectFor(token.index, token.end);
    if (!subject) continue;

    const owner = ownerAt(subject.index);
    if (!owner) continue;

    if (subject.kind === "angle") {
      const actual = ascendantOf[owner];
      if (actual === null) {
        violations.push({
          kind: "angles_without_time",
          detail:
            `${nameOf[owner]} için doğum saati bilinmiyorken yükselen bir burca ` +
            `yerleştirilmiş ("${excerpt(text, token.index, token.end)}")`,
        });
      } else if (actual !== token.sign) {
        violations.push({
          kind: "planet_sign",
          detail:
            `${nameOf[owner]} — yükselen ${signNameTr[token.sign]} yazılmış, ` +
            `doğrusu ${signNameTr[actual]} ("${excerpt(text, token.index, token.end)}")`,
        });
      }
      continue;
    }

    if (subject.kind !== "planet") continue;
    const actual = signOf[owner].get(subject.planet);
    if (actual && actual !== token.sign) {
      violations.push({
        kind: "planet_sign",
        detail:
          `${nameOf[owner]} — ${planetNameTr[subject.planet]} ${signNameTr[token.sign]} ` +
          `yazılmış, doğrusu ${signNameTr[actual]} ` +
          `("${excerpt(text, token.index, token.end)}")`,
      });
    }
  }

  // ── Uydurma temaslar ──────────────────────────────────────────────────
  //
  // Gerçekten var olan bağlar: iki harita arasındaki çapraz açılar ve her
  // kişinin kendi haritasındaki açılar. Yön iki türlü de kabul ediliyor —
  // model "Mehmet'in Mars'ı Ayşe'nin Venüs'ünü" diye yazdığında olgu
  // sayfasındaki sırayı ters çevirmiş olur ama anlattığı açı aynı açıdır.
  const connected = new Set<string>();
  for (const aspect of facts.allAspects) {
    connected.add(`a:${aspect.a}|b:${aspect.b}`);
    connected.add(`b:${aspect.b}|a:${aspect.a}`);
  }
  for (const [owner, personFacts] of [
    ["a", facts.a.facts],
    ["b", facts.b.facts],
  ] as Array<[Owner, SynastryFacts["a"]["facts"]]>) {
    for (const aspect of personFacts.aspects) {
      connected.add(`${owner}:${aspect.a}|${owner}:${aspect.b}`);
      connected.add(`${owner}:${aspect.b}|${owner}:${aspect.a}`);
    }
  }

  const planetTokens = tokens.filter(
    (token): token is Extract<Token, { kind: "planet" }> => token.kind === "planet",
  );
  const reported = new Set<string>();

  for (let i = 1; i < planetTokens.length; i += 1) {
    const earlier = planetTokens[i - 1];
    const current = planetTokens[i];
    if (broken(earlier.end, current.index)) continue;

    const earlierOwner = ownerAt(earlier.index);
    const currentOwner = ownerAt(current.index);
    if (!earlierOwner || !currentOwner) continue;
    if (earlier.planet === current.planet && earlierOwner === currentOwner) continue;

    const between = text.slice(earlier.end, current.index);
    const after = text.slice(current.end, current.end + RELATION_WINDOW);
    if (!DYNAMIC_RELATION.test(between) && !DYNAMIC_RELATION.test(after)) continue;

    const key = `${earlierOwner}:${earlier.planet}|${currentOwner}:${current.planet}`;
    if (connected.has(key) || reported.has(key)) continue;
    reported.add(key);

    violations.push({
      kind: "invented_synastry_aspect",
      detail:
        `${nameOf[earlierOwner]} — ${planetNameTr[earlier.planet]} ile ` +
        `${nameOf[currentOwner]} — ${planetNameTr[current.planet]} arasında bir etki ` +
        `anlatılmış, ama ikisi arasında açı yok ` +
        `("${excerpt(text, earlier.index, current.end)}")`,
    });
  }

  // ── Doğum saati olmadan ev ────────────────────────────────────────────
  if (!facts.bothHaveBirthTime) {
    for (const token of tokens) {
      if (token.kind !== "house") continue;
      violations.push({
        kind: "house_without_time",
        detail:
          `İkisinden en az birinin doğum saati bilinmiyorken "${token.house}. ev" ` +
          `ifadesi kullanılmış ("${excerpt(text, token.index, token.end)}")`,
      });
      break;
    }
  }

  return violations;
}
