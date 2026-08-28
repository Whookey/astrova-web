// Özel adlara kesme işaretiyle getirilen Türkçe ekler.
//
// İlişki raporu bunu zorunlu kıldı: metin her cümlede "Ayşe'nin Venüs'ü" demek
// zorunda, çünkü iki harita var ve sahipsiz bir gezegen adı hiçbir şey ifade
// etmiyor. Eki sabit bir dizeyle üretmek — `${ad}'in` — üç isimden ikisinde
// yanlış yazıyor: "Ayşe'in", "Burak'in". Bunlar modele verilen olgu sayfasında
// geçtiği için de rapora kopyalanıyor, yani parasını ödemiş kişinin okuduğu
// metne kadar gidiyor.
//
// Kural kısa ve tam olarak uygulanabilir: son ünlüye göre dörtlü ünlü uyumu,
// ünlüyle biten adlarda kaynaştırma ünsüzü.

const VOWELS = "aeıioöuüAEIİOÖUÜ";

/** Dörtlü ünlü uyumu: son ünlü hangi gruptaysa ek de o grubun ünlüsünü alır. */
const HARMONY: Record<string, "ı" | "i" | "u" | "ü"> = {
  a: "ı", ı: "ı", A: "ı", I: "ı",
  e: "i", i: "i", E: "i", "İ": "i",
  o: "u", u: "u", O: "u", U: "u",
  ö: "ü", ü: "ü", "Ö": "ü", "Ü": "ü",
};

function lastVowel(word: string): string | null {
  for (let i = word.length - 1; i >= 0; i -= 1) {
    if (VOWELS.includes(word[i])) return word[i];
  }
  return null;
}

function endsWithVowel(word: string) {
  const last = word.trim().slice(-1);
  return VOWELS.includes(last);
}

/**
 * İyelik/tamlayan eki: "Ayşe" → "Ayşe'nin", "Burak" → "Burak'ın".
 *
 * Ünlüyle biten adlarda kaynaştırma "n"si giriyor. Ünlüsü hiç olmayan bir ad
 * (kısaltma, tek harf) gelirse "in" varsayılıyor — yanlış olabilir ama bir
 * şey yazmamaktan iyi ve bu girdi pratikte forma girilemiyor.
 */
export function genitive(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return trimmed;

  const vowel = lastVowel(trimmed);
  const suffix = vowel ? HARMONY[vowel] ?? "i" : "i";
  return `${trimmed}'${endsWithVowel(trimmed) ? "n" : ""}${suffix}n`;
}

/**
 * Üçüncü tekil iyelik eki: "Güneş" → "Güneş'i", "Mars" → "Mars'ı".
 *
 * Gezegen adlarının tamamı ünsüzle bittiği için kaynaştırma "s"si bu projede
 * hiç devreye girmiyor; yine de doğru olsun diye yazılı.
 */
export function possessed(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return trimmed;

  const vowel = lastVowel(trimmed);
  const suffix = vowel ? HARMONY[vowel] ?? "i" : "i";
  return `${trimmed}'${endsWithVowel(trimmed) ? "s" : ""}${suffix}`;
}
