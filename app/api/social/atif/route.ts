import { isAuthorizedCronRequest } from "@/lib/api/cron-auth";
import { describeDbError, isMissingColumnError, isMissingTableError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

// Reels motorunun "hangi video satış getirdi" sorusuna verilen cevap.
//
// Motor tarafında `PerformansDefteri.is_skoru` bir videonun iş başarısını
// `satis * 20 + hesaplama * 3 + oturum * 1` diye hesaplıyor ve site ölçüsü
// yoksa `None` dönüyor — yani "bilmiyoruz". Bugüne kadar her video için
// `None` dönüyordu: soru sorulabiliyordu, cevap hiçbir yere yazılmıyordu.
//
// Oturum ve hesaplama sayısı GA4'ten geliyor (`ga4_csv_oku`). Satış oradan
// gelemiyor: ödeme Shopier'in alan adında yapılıyor, alıcı siteye oradan
// dönüyor ve GA4 bunu yönlendireni `shopier.com` olan yeni bir oturum olarak
// görüyor. Satın alma, onu getiren videoyla aynı oturumda olmadığı için
// kampanyaya hiç yazılmıyor. Bu uç nokta o tek boşluğu kapatıyor ve cevabı
// tahminden değil, sipariş tablosundan veriyor.
//
// Neden kimlik doğrulaması var: içerik uçları (`/api/social/today`) açık,
// çünkü orada yayımlanmış metin var. Burada satış sayısı var. Kaç rapor
// satıldığı yayımlanmış bir bilgi değil.
//
// NE DÖNMÜYOR: sipariş kodu, adres, ad, doğum verisi, tutar. Dönen tek şey
// içerik kimliği başına sayı — kişiye inen hiçbir alan yok.

export const dynamic = "force-dynamic";

// Tek seferde okunan en fazla satır. Sipariş sayısı bunun üstüne çıktığında
// sayfalama gerekiyor; sessizce eksik saymamak için cevapta `kirpildi` bayrağı
// dönüyor ve eksik bir sayıya bakarak karar verilmediği görülebiliyor.
const EN_FAZLA = 5000;

type Satir = {
  content_id: string | null;
  ilk_content_id: string | null;
  status: string | null;
};

type Olcu = {
  /** Bu videodan gelip ödeme adımına kadar giden sipariş sayısı. */
  siparis: number;
  /** Bunların ödenmiş olanları — motorun `is_skoru` hesabındaki `satis`. */
  satis: number;
  /** İlk dokunuşu bu video olan ödenmiş sipariş sayısı. */
  satis_ilk: number;
};

function bos(): Olcu {
  return { siparis: 0, satis: 0, satis_ilk: 0 };
}

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz istek.", 401);
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const { data, error } = await admin
    .from("natal_orders")
    .select("content_id, ilk_content_id, status")
    .or("content_id.not.is.null,ilk_content_id.not.is.null")
    .order("created_at", { ascending: false })
    .limit(EN_FAZLA + 1);

  if (error) {
    // Migration'ı çalışmamış bir veritabanında bu uç nokta boş dönmeli, hata
    // değil: motorun tarafında "site ölçüsü yok" zaten geçerli bir durum ve
    // bir 500, ölçüm eksikliğini üretim hatası gibi gösterirdi.
    if (isMissingTableError(error) || isMissingColumnError(error)) {
      return apiSuccess({
        olculer: {},
        kirpildi: false,
        hazir: false,
        not: "20260901_siparis_atif.sql migration'ı çalıştırılmalı",
      });
    }
    console.error("atif ozeti okunamadi", {
      scope: "api_social_atif",
      error: describeDbError(error, "20260901_siparis_atif.sql"),
    });
    return apiFailure("QUERY_FAILED", "Ölçüler okunamadı.", 503);
  }

  const satirlar = (data ?? []) as Satir[];
  const kirpildi = satirlar.length > EN_FAZLA;

  const olculer: Record<string, Olcu> = {};
  for (const satir of satirlar.slice(0, EN_FAZLA)) {
    // Ödenmiş sayılan iki durum var: `paid` ve `delivered`. Teslim edilmiş bir
    // sipariş hâlâ bir satış; yalnızca `paid` sayılsaydı teslimat, satış
    // sayısını düşüren bir işlem olurdu.
    const odendi = satir.status === "paid" || satir.status === "delivered";

    if (satir.content_id) {
      const kayit = (olculer[satir.content_id] ??= bos());
      kayit.siparis += 1;
      if (odendi) kayit.satis += 1;
    }

    // İlk dokunuş kendi sayacında duruyor. `satis` ile toplanmıyor: biri
    // "bu video satışı kapattı", diğeri "bu video bu kişiyi getirdi" demek ve
    // ikisini tek sayıda toplamak, bir satışı iki kez saymak olurdu.
    if (odendi && satir.ilk_content_id) {
      (olculer[satir.ilk_content_id] ??= bos()).satis_ilk += 1;
    }
  }

  return apiSuccess({ olculer, kirpildi, hazir: true });
}
