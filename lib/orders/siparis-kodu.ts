// Sipariş kodunun biçimi — AST- ve altı büyük harf/rakam.
//
// Kural çerezle birlikte doğdu ve bir süre orada yaşadı, ama çereze ait
// değil: aynı biçim adres çubuğundan gelen `?kod=`, onay bağlantısındaki
// `kod` ve destek yazışmasında elle yazılan kod için de geçerli. Ortak yere
// taşınmasının somut sebebi ise şu: siparis-kurabiyesi.ts `next/headers`
// okuyor, yani yalnızca bir istek bağlamında çalışabiliyor. Biçim denetimi
// için o dosyaya uğramak, saf bir düzenli ifadeyi Next çalışma zamanına
// bağımlı hâle getiriyordu -- teslim onayı modülü onun yüzünden istek dışında
// hiç yüklenemiyordu.
//
// Kodun kendisi ödeme sağlayıcısından gelmiyor; biz üretiyoruz
// (app/api/natal/order). Alfabede 0/O/1/I/5/S yok: kod sesli okunuyor ve
// yeniden yazılıyor.

const BICIM = /^AST-[A-Z0-9]{6}$/;

/**
 * Kod biçimce geçerli mi.
 *
 * Denetim, kodun geldiği her yerde kullanıcının değiştirebildiği bir alan
 * olduğu için var: çerez, sorgu dizesi, e-postadan yapıştırılan adres.
 * Kod yalnızca bir arama anahtarı olsa bile, denetlenmemiş bir girdiyi
 * sorguya taşımak alışkanlık hâline gelecek bir şey değil.
 */
export function siparisKoduGecerli(kod: string): boolean {
  return BICIM.test(kod);
}
