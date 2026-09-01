import { cityOptions, DEFAULT_CITY_NAME } from "./cities";

// Ücretsiz hesaplayıcıdan doğum haritasına giden köprünün ortak dili.
//
// Yükselen burç hesaplayıcısı, kullanıcıdan doğum haritasının ihtiyaç duyduğu
// üç bilgiyi de alıyor: tarih, saat, şehir. Sonra sonucu gösterip ziyaretçiyi
// içerik sayfalarına yolluyordu — yani huninin en değerli girdisi, tam
// toplandığı anda çöpe gidiyordu. Aynı kişi haritasını görmek istediğinde üç
// alanı baştan dolduruyordu.
//
// Bu dosya o üç alanı adrese yazan ve karşı tarafta geri okuyan tek yer.
// İkisinin ayrı ayrı parametre adı uydurması, bir tarafta yapılan bir
// değişikliğin diğer tarafı sessizce bozması demekti.
//
// Adres çubuğu kullanıcının değiştirebildiği bir alan: okunan her değer burada
// biçim denetiminden geçiyor ve şehir yalnızca listedeki 81 ilden biri olabilir.
// Geçersiz bir parametre hata üretmiyor, yalnızca yok sayılıyor — köprüden
// geçen kişi bozuk bir bağlantı yüzünden boş forma düşmesin.

export type HaritaGirdisi = {
  /** YYYY-MM-DD */
  birthDate: string;
  /** HH:MM — saat bilinmiyorsa boş. */
  birthTime: string;
  cityName: string;
};

const TARIH_BICIMI = /^\d{4}-\d{2}-\d{2}$/;
const SAAT_BICIMI = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Sorgu dizesindeki alan adları. Tek kaynak: iki taraf da buradan okuyor. */
export const ALAN = {
  tarih: "tarih",
  saat: "saat",
  sehir: "sehir",
} as const;

/**
 * Hesaplayıcı sonucundan doğum haritası sayfasına giden bağlantı.
 *
 * Sonuç ekranındaki düğme buraya bağlanıyor; ziyaretçi karşı tarafta aynı üç
 * alanı tekrar doldurmuyor.
 */
export function haritaBaglantisi(girdi: HaritaGirdisi, hedef = "/dogum-haritasi"): string {
  const parametreler = new URLSearchParams();
  if (TARIH_BICIMI.test(girdi.birthDate)) parametreler.set(ALAN.tarih, girdi.birthDate);
  if (SAAT_BICIMI.test(girdi.birthTime)) parametreler.set(ALAN.saat, girdi.birthTime);
  if (cityOptions.some((sehir) => sehir.name === girdi.cityName)) {
    parametreler.set(ALAN.sehir, girdi.cityName);
  }

  const sorgu = parametreler.toString();
  return sorgu ? `${hedef}?${sorgu}#harita-formu` : hedef;
}

export type OkunanGirdi = {
  birthDate: string;
  birthTime: string;
  cityName: string;
  /** Üç alan da geçerli geldi mi — harita doğrudan hesaplanabilir. */
  tam: boolean;
};

/**
 * Adresteki köprü parametrelerini forma geri okur.
 *
 * `tam` yalnızca üçü de geçerliyken doğru oluyor; form o durumda haritayı
 * kendiliğinden hesaplıyor. Eksik gelen bir bağlantıda alanlar dolduruluyor
 * ama düğmeye basma kararı ziyaretçide kalıyor.
 */
export function girdiOku(params: URLSearchParams): OkunanGirdi | null {
  const tarih = params.get(ALAN.tarih)?.trim() ?? "";
  const saat = params.get(ALAN.saat)?.trim() ?? "";
  const sehir = params.get(ALAN.sehir)?.trim() ?? "";

  const gecerliTarih = TARIH_BICIMI.test(tarih) ? tarih : "";
  const gecerliSaat = SAAT_BICIMI.test(saat) ? saat : "";
  const gecerliSehir = cityOptions.some((secenek) => secenek.name === sehir)
    ? sehir
    : "";

  if (!gecerliTarih && !gecerliSaat && !gecerliSehir) return null;

  return {
    birthDate: gecerliTarih,
    birthTime: gecerliSaat,
    cityName: gecerliSehir || DEFAULT_CITY_NAME,
    tam: Boolean(gecerliTarih && gecerliSaat && gecerliSehir),
  };
}
