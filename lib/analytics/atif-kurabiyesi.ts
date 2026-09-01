import { cookies } from "next/headers";
import { ILK_AD, SON_AD, atifAlanlari, coz, type AtifAlanlari } from "./atif";

// Kurabiyeden atıf okuma — yalnızca sunucu tarafı.
//
// `atif.ts`ten ayrı duruyor çünkü orası ara katmanın (Edge) da kullandığı saf
// modül ve `next/headers` oraya girerse ara katman derlenmiyor.

/**
 * Sipariş satırına yazılacak atıf alanlarını kurabiyelerden toplar.
 *
 * Hiçbir dokunuş yoksa `null` dönüyor: doğrudan siteye gelen, arama motorundan
 * gelen ya da çerezi silmiş bir alıcı bu. Ona uydurma bir kaynak yazmaktansa
 * alanları boş bırakmak doğru — "bilinmiyor" ile "doğrudan geldi" farklı iki
 * cevap ve ikisini karıştırmak, videoların payını olduğundan büyük gösterir.
 */
export async function atifOku(): Promise<AtifAlanlari | null> {
  const kavanoz = await cookies();
  const ilk = coz(kavanoz.get(ILK_AD)?.value);
  const son = coz(kavanoz.get(SON_AD)?.value);
  return atifAlanlari(ilk, son);
}
