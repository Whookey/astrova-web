// Satışın yapıldığı yer: Instagram mesaj kutusu.
//
// Ziyaretçinin büyük kısmı Reels'ten gelen, kart bilgisi yazmayı bilmeyen ya
// da yazmak istemeyen bir kesim. Siteye gelip ne yapacağını anlamadan
// çıkıyordu. Mesaj kutusu ise herkesin zaten kullandığı yer: kişi doğum
// bilgisini yazıyor, analiz /admin'den hazırlanıp bağlantısı ona gönderiliyor.
// Shopier satışı yerinde duruyor, ama artık ikinci yol.
//
// ig.me/m/<hesap> telefonda Instagram uygulamasını doğrudan o hesabın mesaj
// ekranında açıyor; uygulama yoksa tarayıcıda profil açılıyor.

export const INSTAGRAM_HESABI = "astrovaapp";

export const INSTAGRAM_MESAJ_ADRESI = `https://ig.me/m/${INSTAGRAM_HESABI}`;

export const INSTAGRAM_PROFIL_ADRESI = `https://www.instagram.com/${INSTAGRAM_HESABI}/`;

/** Mesaja yazılacak tek kelime — videoların açıklamasında da aynısı geçiyor. */
export const MESAJ_KELIMESI = "HARİTA";
