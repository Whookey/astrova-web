// "2 Ocak 2026, 16:30" — bir siparişin doğum satırı, okunur hâliyle.
//
// Üç yerde birden gerekiyordu: satış bildirimi, ödeme bekliyor bildirimi ve
// yarım kalan sipariş hatırlatması. Üçünde ayrı ayrı yazılmıştı ve ay adları
// dizisi de üç kez kopyalanmıştı; bir postada "16:30" görünürken diğerinde
// "16:30:00" görünmesi, satıcının aynı siparişi iki farklı sipariş sanmasına
// yetiyordu. Tek yer, tek biçim.

const AYLAR_TR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

/**
 * Doğum tarihini ve varsa saatini tek satıra yazar.
 *
 * Tarih okunamazsa ham değeri döndürüyor, boş dize değil: bozuk bir satırın
 * satıcıya olduğu gibi görünmesi, sessizce kaybolmasından iyidir -- kaybolan
 * satır, siparişin verisi yokmuş gibi okunur.
 */
export function dogumEtiketi(tarih: string | null, saat: string | null): string {
  if (!tarih) return "—";

  const [yil, ay, gun] = tarih.split("-").map(Number);
  if (!yil || !ay || !gun) return tarih;

  const govde = `${gun} ${AYLAR_TR[ay - 1] ?? ""} ${yil}`.trim();
  return saat ? `${govde}, ${saat.slice(0, 5)}` : govde;
}
