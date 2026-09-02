import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Dışarıdan bakan sağlık ucu.
 *
 * Kokpit bunu okuyor. Süpürgenin içindeki alarm yalnızca *tek bir siparişin*
 * takıldığını yakalayabilir; süpürgenin kendisi hiç çalışmazsa o alarm da hiç
 * çalmaz. Kendini izleyen bir sistem, kendi ölümünü haber veremez. Bu uç
 * tam olarak o boşluğu kapatmak için var: sistemin dışından bakıp "en son ne
 * zaman bir şey teslim edildi" sorusuna cevap veriyor.
 *
 * Ölçtüğü şey bileşen değil sonuç. Supabase ayakta mı, Resend anahtarı yerinde
 * mi -- bunların hepsi "sağlıklı" görünürken müşteriye günlerce rapor
 * gitmeyebilir; GTAViceNews'te on yedi gün boyunca tam olarak bu oldu. Buradaki
 * tek gerçek sinyal, ödenmiş bir siparişin ne kadar süredir beklediği.
 *
 * Kimlik doğrulaması yok, GTAViceNews'in /api/health ucuyla aynı gerekçeyle:
 * hiçbir kişisel veri, sipariş kodu veya tutar dönmüyor -- yalnızca sayılar ve
 * bir zaman damgası. Gizli anahtarın yerinde olup olmadığını anlamak için gizli
 * anahtar gerektiren bir uç, arıza anında işe yaramaz.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Bu süreyi aşan ödenmiş sipariş kırmızı sayılır. */
const KIRMIZI_ESIGI_DK = 45;
/** Bu süreyi aşan ödenmiş sipariş sarı sayılır. */
const SARI_ESIGI_DK = 20;

type Isik = "yesil" | "sari" | "kirmizi" | "bilinmiyor";

export async function GET() {
  const db = createAdminSupabaseClient();

  if (!db) {
    return Response.json(
      { isik: "bilinmiyor" as Isik, hata: "supabase yapılandırılmamış" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const simdi = Date.now();
    const gunOnce = new Date(simdi - 86_400_000).toISOString();

    const [bekleyen, sonTeslim, gunlukTeslim, alarmli] = await Promise.all([
      // Ödenmiş, teslim edilmemiş siparişler — en eskisi ne kadar bekliyor?
      db
        .from("natal_orders")
        .select("created_at")
        .eq("status", "paid")
        .is("delivered_at", null)
        .order("created_at", { ascending: true })
        .limit(1),
      // En son başarılı teslimat.
      db
        .from("natal_orders")
        .select("delivered_at")
        .not("delivered_at", "is", null)
        .order("delivered_at", { ascending: false })
        .limit(1),
      // Son 24 saatte teslim edilen.
      db
        .from("natal_orders")
        .select("*", { count: "exact", head: true })
        .gte("delivered_at", gunOnce),
      // Alarmı gönderilmiş ama hâlâ teslim edilmemiş — bilinen, açık arızalar.
      db
        .from("natal_orders")
        .select("*", { count: "exact", head: true })
        .eq("status", "paid")
        .is("delivered_at", null)
        .not("alarm_sent_at", "is", null),
    ]);

    const enEskiBekleyen = bekleyen.data?.[0]?.created_at as string | undefined;
    const bekleyenDakika = enEskiBekleyen
      ? Math.round((simdi - Date.parse(enEskiBekleyen)) / 60_000)
      : null;

    const sonTeslimAt = sonTeslim.data?.[0]?.delivered_at as string | undefined;

    let isik: Isik = "yesil";
    if (bekleyenDakika !== null && bekleyenDakika >= KIRMIZI_ESIGI_DK) isik = "kirmizi";
    else if (bekleyenDakika !== null && bekleyenDakika >= SARI_ESIGI_DK) isik = "sari";

    // Alarmı gitmiş ve hâlâ teslim edilmemiş sipariş varsa bekleme süresi ne
    // olursa olsun kırmızı: bu, hattın denemeyi bıraktığı anlamına geliyor.
    if ((alarmli.count ?? 0) > 0) isik = "kirmizi";

    return Response.json(
      {
        isik,
        bekleyen_siparis: bekleyenDakika === null ? 0 : 1,
        en_uzun_bekleme_dk: bekleyenDakika,
        alarmi_gonderilmis: alarmli.count ?? 0,
        son_teslim: sonTeslimAt ?? null,
        son_teslimden_bu_yana_saat: sonTeslimAt
          ? Math.round((simdi - Date.parse(sonTeslimAt)) / 3_600_000)
          : null,
        teslim_24s: gunlukTeslim.count ?? 0,
        olculdu: new Date(simdi).toISOString(),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      {
        isik: "bilinmiyor" as Isik,
        hata: error instanceof Error ? error.message : "bilinmeyen hata",
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
