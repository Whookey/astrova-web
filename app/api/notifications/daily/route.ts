import { isAuthorizedCronRequest } from "@/lib/api/cron-auth";
import { buildDailyHoroscope } from "@/lib/content/daily-horoscope-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { describeDbError, isMissingColumnError, isMissingTableError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { gunlukSaatiGeldiMi, yerelGun, yerelSaat } from "@/lib/push/quiet-hours";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

// Günlük burç bildirimini **oluşturan** iş.
//
// Bildirimin her parçası zaten vardı: metni (`lib/push/messages.ts`), derin
// bağlantısı (`/burcum`), sessiz saat kuralı, kategori tercihi ve kişi başına
// saat tercihi (`notification_preferences.daily_hour`). Eksik olan tek şey
// satırı yazan taraftı — `gunlukSaatiGeldiMi` tanımlıydı ve hiçbir yerden
// çağrılmıyordu. Yani en güçlü geri getirme aracı baştan sona kurulmuş ama hiç
// tetiklenmiyordu.
//
// Bu uç yalnızca `notifications` satırını yazıyor; gönderme işi
// `/api/notifications/push`e ait. İkisini ayırmak, sessiz saat ve ölü jeton
// mantığının tek yerde kalmasını sağlıyor: bu iş "kime bugün yorum
// gönderilecek" sorusuna, o iş "nasıl teslim edilecek" sorusuna bakıyor.
//
// Zamanlama: beş dakikada bir, push işiyle aynı sıklıkta.

export const dynamic = "force-dynamic";

const MIGRATION = "20260901_gunluk_burc_bildirimi.sql";

// Tek turda yazılacak en fazla satır. Saat karşılaştırması saatin tamamını
// kapsadığı için iş aynı saat içinde birçok kez dönüyor; kalanlar bir sonraki
// turda yazılıyor ve `dedupe_key` yazılmış olanları eliyor.
const BATCH = 500;

type PrefRow = {
  user_id: string;
  timezone: string | null;
  daily_hour: number | null;
};

type ProfileRow = { id: string; zodiac_sign: string | null };
type HoroscopeRow = { zodiac_sign: string; headline: string | null; short_summary: string | null };

export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("unauthorized", "Yetkisiz.", 401);
  }

  const supabase = createAdminSupabaseClient();
  if (!supabase) return apiFailure("unconfigured", "Sunucu yapılandırılmamış.", 503);

  const simdi = new Date();

  // 1) Günlük yorumu açık olan ve cihazı olan kişiler.
  //
  // Cihaz koşulu bilerek: bu satırın tek işi telefonu titretmek. Günün yorumu
  // uygulamada zaten `/burcum` ekranında duruyor, dolayısıyla cihazı olmayan
  // uykudaki bir hesap için satır yazmak, kimsenin görmeyeceği bir bildirimle
  // tabloyu büyütmekten başka bir şey yapmazdı.
  const { data: tokenRows, error: tokenError } = await supabase
    .from("push_tokens")
    .select("user_id")
    .is("disabled_at", null);

  if (tokenError) {
    console.error("push jetonlari okunamadi", {
      scope: "api_daily",
      reason: describeDbError(tokenError, "20260831_push_notifications.sql"),
    });
    return apiFailure("query_failed", "Jetonlar okunamadı.", 503);
  }

  const cihazliKullanicilar = [...new Set(((tokenRows ?? []) as { user_id: string }[]).map((t) => t.user_id))];
  if (cihazliKullanicilar.length === 0) {
    return apiSuccess({ aday: 0, yazilan: 0, atlanan: 0 });
  }

  const { data: prefs, error: prefError } = await supabase
    .from("notification_preferences")
    .select("user_id, timezone, daily_hour")
    .eq("daily_horoscope", true)
    .in("user_id", cihazliKullanicilar);

  if (prefError) {
    console.error("bildirim tercihleri okunamadi", {
      scope: "api_daily",
      reason: describeDbError(prefError, "20260831_community_text_only.sql"),
    });
    return apiFailure("query_failed", "Tercihler okunamadı.", 503);
  }

  // 2) Saati gelenler — herkesin kendi saat diliminde.
  const adaylar = ((prefs ?? []) as PrefRow[]).filter((p) => {
    const tz = p.timezone ?? "Europe/Istanbul";
    return gunlukSaatiGeldiMi(yerelSaat(simdi, tz), p.daily_hour ?? 9);
  });

  if (adaylar.length === 0) {
    return apiSuccess({ aday: 0, yazilan: 0, atlanan: 0 });
  }

  const parti = adaylar.slice(0, BATCH);

  // 3) Kimin hangi burcu — yorum burçtan geliyor.
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, zodiac_sign")
    .in("id", parti.map((p) => p.user_id));

  const burcByUser = new Map<string, string>();
  for (const p of (profiles ?? []) as ProfileRow[]) {
    if (p.zodiac_sign) burcByUser.set(p.id, p.zodiac_sign);
  }

  // 4) Günün yorumları. Tek sorgu: kişi başına ayrı sormak, aynı on iki satırı
  //    yüzlerce kez okumak olurdu.
  //
  //    Tarih kişinin kendi günü olduğu için birden fazla gün gerekebiliyor —
  //    saat dilimleri gün sınırını farklı yerlerde geçiyor.
  const gunler = [...new Set(parti.map((p) => yerelGun(simdi, p.timezone ?? "Europe/Istanbul")))];
  const { data: horoscopes } = await supabase
    .from("daily_horoscopes")
    .select("zodiac_sign, headline, short_summary, date")
    .in("date", gunler);

  const yorumByKey = new Map<string, HoroscopeRow>();
  for (const h of (horoscopes ?? []) as (HoroscopeRow & { date: string })[]) {
    yorumByKey.set(`${h.date}:${h.zodiac_sign}`, h);
  }

  // 5) Satırlar.
  const satirlar: Record<string, unknown>[] = [];
  let burcsuz = 0;
  let yorumsuz = 0;

  for (const p of parti) {
    const burc = burcByUser.get(p.user_id);
    // Burcunu seçmemiş kişiye "burcunun yorumu hazır" demek anlamsız.
    if (!burc) {
      burcsuz += 1;
      continue;
    }

    const gun = yerelGun(simdi, p.timezone ?? "Europe/Istanbul");
    const yorum = yorumByKey.get(`${gun}:${burc}`);

    // Tablodaki satır yoksa üreteç kullanılıyor — sitenin kendi yaptığı gibi.
    //
    // `daily_horoscopes` bir işin doldurduğu tablo değil: yorum deterministik
    // bir üreteçten geliyor (`buildDailyHoroscope`, tarih ve burçla
    // tohumlanmış) ve sayfalar satır yoksa ona düşüyor. Bildirim tabloya
    // bağlansaydı, o gün o burcun sayfasını kimse açmamışsa bildirim de hiç
    // gitmezdi — yani en çok ihtiyaç duyulan yerde, uykudaki kullanıcıda,
    // hiç çalışmazdı.
    //
    // Üreteç aynı gün için her zaman aynı cevabı veriyor, dolayısıyla
    // bildirimdeki cümle kişinin uygulamada göreceği cümlenin aynısı.
    let govde: string | null = yorum?.headline?.trim() || yorum?.short_summary?.trim() || null;
    if (!govde && (zodiacSigns as readonly string[]).includes(burc)) {
      govde = buildDailyHoroscope(burc as ZodiacSign, gun).headline.trim() || null;
    }

    if (!govde) {
      yorumsuz += 1;
      continue;
    }

    satirlar.push({
      user_id: p.user_id,
      kind: "daily_horoscope",
      actor_id: null,
      target_type: null,
      target_id: null,
      body: govde,
      dedupe_key: `daily:${p.user_id}:${gun}`,
    });
  }

  if (satirlar.length === 0) {
    return apiSuccess({ aday: adaylar.length, yazilan: 0, atlanan: burcsuz + yorumsuz, burcsuz, yorumsuz });
  }

  // Tekillik veritabanında: `dedupe_key` benzersiz ve çakışan satır sessizce
  // düşüyor. Uygulama katmanında "önce bak, sonra yaz" demek, aynı anda dönen
  // iki turun ikisinin de boş görüp ikisinin de yazması demekti.
  const { error: insertError, count } = await supabase
    .from("notifications")
    .upsert(satirlar, { onConflict: "dedupe_key", ignoreDuplicates: true, count: "exact" });

  if (insertError) {
    if (isMissingTableError(insertError) || isMissingColumnError(insertError)) {
      console.error("gunluk bildirim yazilamadi: sema eksik", {
        scope: "api_daily",
        hint: `${MIGRATION} migration'ı çalıştırılmalı`,
      });
      return apiFailure("migration_required", "Şema eksik.", 503);
    }
    console.error("gunluk bildirim yazilamadi", {
      scope: "api_daily",
      reason: describeDbError(insertError, MIGRATION),
    });
    return apiFailure("insert_failed", "Bildirim yazılamadı.", 503);
  }

  return apiSuccess({
    aday: adaylar.length,
    yazilan: count ?? satirlar.length,
    atlanan: burcsuz + yorumsuz,
    burcsuz,
    yorumsuz,
  });
}
