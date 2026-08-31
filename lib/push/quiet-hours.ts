// Sessiz saatler.
//
// Bildirim tercihlerindeki kategori anahtarlari veritabani tetikleyicisinde
// uygulaniyor (notifications_respect_preferences): kapatilan kategori hic
// kaydedilmiyor. Sessiz saat ise oradan uygulanamiyor, cunku bildirimin
// **kaydini** bastirmak, kisinin sabah uyandiginda o bildirimi hic gormemesi
// demek olurdu. Gece gelen bir yorum, sabah gorulmeye devam etmeli; yalnizca
// telefonu titretmemeli.
//
// Bu yuzden kural burada: push gonderilirken.

/**
 * Kisinin kendi saat diliminde su anki saat (0-23).
 *
 * `Intl` bilinmeyen bir saat dilimi adinda hata firlatiyor; veritabanindaki
 * degeri dogrulayan bir sey yok ve elle duzenlenmis bir satir butun isi
 * durdurabilir. O yuzden hata yakalaniyor ve yedege dusuluyor.
 */
export function yerelSaat(now: Date, timezone: string, yedek = "Europe/Istanbul"): number {
  for (const bolge of [timezone, yedek]) {
    if (!bolge) continue;
    try {
      const metin = new Intl.DateTimeFormat("en-GB", {
        timeZone: bolge,
        hour: "2-digit",
        hour12: false,
      }).format(now);
      const saat = Number.parseInt(metin, 10);
      if (Number.isFinite(saat) && saat >= 0 && saat <= 23) return saat;
    } catch {
      // sonraki adaya gec
    }
  }
  return now.getUTCHours();
}

/**
 * Su an sessiz saat araliginda mi.
 *
 * Aralik gece yarisini asabiliyor (23:00–08:00) ve asagidaki karsilastirma
 * bunu ayri ele aliyor: `from > to` oldugunda aralik iki parcaya boluyor.
 * Tek bir `saat >= from && saat < to` ifadesi, gunun en cok kullanilan sessiz
 * araligini hic yakalamazdi.
 *
 * `from === to` sessiz saat yok demek. Bos birakmak yerine esitlik kullanmak,
 * iki ayri null durumunu ortadan kaldiriyor.
 */
export function sessizMi(saat: number, from: number, to: number): boolean {
  if (from === to) return false;
  if (from < to) return saat >= from && saat < to;
  return saat >= from || saat < to;
}

/**
 * Gunluk burc bildiriminin saati geldi mi.
 *
 * Is bes dakikada bir calisiyor; "saat esit mi" demek, isin o saatin icinde en
 * az bir kez donmesine guveniyor. Bir dagitim gecikmesi o pencereyi kacirirsa
 * bildirim o gun hic gitmiyor -- bu yuzden karsilastirma saatin tamamini
 * kapsiyor, tek bir dakikayi degil.
 */
export function gunlukSaatiGeldiMi(saat: number, hedef: number): boolean {
  return saat === hedef;
}
