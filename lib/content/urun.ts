// Satılan iki ürünün adı, özeti ve çağrı metni — tek yerde.
//
// Ad üç ayrı yerde geçiyor: satış kartında, mesafeli satış sözleşmesinde ve
// schema.org ürün verisinde. Üçü ayrı ayrı yazıldığı sürece birbirinden
// kayıyordu; sözleşmede "Detaylı Doğum Haritası Raporu" yazarken sayfada başka
// bir ad görünmesi, dijital üründe alıcının şikâyet edebileceği bir tutarsızlık.
// Sözleşme sayfası da bu dosyadan okuyor, o yüzden ad değiştiğinde ikisi
// birlikte değişiyor.
//
// Adlar bilerek "ne aldığını" söylüyor, ürünün teknik biçimini değil.
// "Detaylı rapor" bir dosya tarifiydi; müşterinin satın aldığı şey dosya değil,
// kendi haritasının ne anlattığı.

export const URUN = {
  natal: {
    /** Sözleşmede, schema.org'da ve satış kartının başlığında geçen tam ad. */
    ad: "Kişiye Özel Doğum Haritası Analizi",
    /** Dar yerlerde: şerit, sabit çubuk, menü. */
    kisa: "Kişisel analiz",
    /** Satın alma düğmesi. Ürün adını değil, kullanıcının yaptığı şeyi söylüyor. */
    cta: "Kişisel Analizimi Al",
    /** Fiyatın hemen altındaki tek cümlelik karşılık. */
    ozet: "Haritandaki gezegenlerin, evlerin ve açıların sana özel yorumu.",
  },
  sinastri: {
    ad: "Kişiye Özel İlişki Analizi",
    kisa: "İlişki analizi",
    cta: "İlişki Analizimizi Al",
    ozet: "İki haritanız arasındaki açıların ve ev bindirmelerinin size özel yorumu.",
  },
} as const;

/** Ödeme kararını kolaylaştıran, hepsi doğrulanabilir dört madde. */
export const GUVEN_MADDELERI = [
  "Kişiye özel — şablon değil",
  "Tek seferlik ödeme, abonelik yok",
  "PDF olarak e-postana gelir",
  "Kart bilgilerin Shopier'de kalır",
] as const;
