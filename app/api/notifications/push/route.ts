import { apiFailure, apiSuccess } from "@/lib/api/response";
import { describeDbError, isMissingTableError } from "@/lib/api/db-errors";
import { isAuthorizedCronRequest } from "@/lib/api/cron-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isDeadToken, sendExpoPush, type PushMessage } from "@/lib/push/expo";
import { sessizMi, yerelSaat } from "@/lib/push/quiet-hours";
import { buildMessage, type NotificationRow } from "@/lib/push/messages";

// Bekleyen bildirimleri push olarak gonderir.
//
// Kategori tercihleri burada kontrol edilmiyor: kapatilan kategori zaten
// notifications tablosuna hic yazilmiyor (notifications_respect_preferences
// tetikleyicisi). Burada uygulanan tek tercih sessiz saat, cunku o bildirimin
// **gonderilme zamaniyla** ilgili -- kaydi bastirmak, kisinin sabah
// uyandiginda bildirimi hic gormemesi demek olurdu.
//
// Is bes dakikada bir calisiyor. Sessiz saatteki bir bildirim isaretlenmeden
// birakiliyor ve sessizlik bitince kendiliginden gonderiliyor; ayrica bir
// kuyruk ya da zamanlayici gerekmiyor.

const MIGRATION = "20260831_push_notifications.sql";

/** Tek turda islenecek en fazla bildirim. */
const BATCH = 200;

/**
 * Bundan eski bir bildirim artik gonderilmiyor.
 *
 * Sessiz saat en fazla bir gece suruyor; 24 saat sonra hala bekleyen bir satir
 * ya gonderilemedi ya da anlamini yitirdi. "Dun aksam biri gonderini begendi"
 * bildirimi, bugun ogleden sonra titreyen bir telefonda ise yaramiyor.
 */
const EN_FAZLA_YAS_SAAT = 24;

type PrefRow = {
  user_id: string;
  timezone: string | null;
  quiet_from: number | null;
  quiet_to: number | null;
};

type TokenRow = { token: string; user_id: string };

type ProfileRow = { id: string; username: string | null; display_name: string | null };

export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("unauthorized", "Yetkisiz.", 401);
  }

  const supabase = createAdminSupabaseClient();
  if (!supabase) return apiFailure("unconfigured", "Sunucu yapılandırılmamış.", 503);

  const simdi = new Date();
  const enEski = new Date(simdi.getTime() - EN_FAZLA_YAS_SAAT * 3600_000).toISOString();

  // 1) Cok eskimis bekleyenleri kapat. Once bu yapiliyor cunku aksi halde
  //    her turda ayni olu satirlar toplu isin yerini dolduruyor ve yeni
  //    bildirimler hic sira alamiyor.
  await supabase
    .from("notifications")
    .update({ pushed_at: simdi.toISOString(), push_skip_reason: "expired" })
    .is("pushed_at", null)
    .lt("created_at", enEski);

  // 2) Bekleyenleri al.
  const { data: pending, error: pendingError } = await supabase
    .from("notifications")
    .select("id,user_id,kind,actor_id,target_type,target_id,body,created_at")
    .is("pushed_at", null)
    .gte("created_at", enEski)
    .order("created_at", { ascending: true })
    .limit(BATCH);

  if (pendingError) {
    console.error("bekleyen bildirimler okunamadı", {
      scope: "api_push",
      reason: describeDbError(pendingError, MIGRATION),
    });
    return apiFailure(
      isMissingTableError(pendingError) ? "migration_missing" : "db_error",
      "Bildirimler okunamadı.",
      503,
    );
  }

  const rows = (pending ?? []) as NotificationRow[];
  if (rows.length === 0) return apiSuccess({ pending: 0, sent: 0, skipped: 0, disabled: 0 });

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const actorIds = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))] as string[];

  const [{ data: prefs }, { data: tokens }, { data: profiles }] = await Promise.all([
    supabase
      .from("notification_preferences")
      .select("user_id,timezone,quiet_from,quiet_to")
      .in("user_id", userIds),
    supabase
      .from("push_tokens")
      .select("token,user_id")
      .in("user_id", userIds)
      .is("disabled_at", null),
    actorIds.length > 0
      ? supabase.from("profiles").select("id,username,display_name").in("id", actorIds)
      : Promise.resolve({ data: [] as ProfileRow[] }),
  ]);

  const prefByUser = new Map<string, PrefRow>(
    ((prefs ?? []) as PrefRow[]).map((p) => [p.user_id, p]),
  );
  const tokensByUser = new Map<string, string[]>();
  for (const row of (tokens ?? []) as TokenRow[]) {
    const liste = tokensByUser.get(row.user_id) ?? [];
    liste.push(row.token);
    tokensByUser.set(row.user_id, liste);
  }
  const profileById = new Map<string, ProfileRow>(
    ((profiles ?? []) as ProfileRow[]).map((p) => [p.id, p]),
  );

  const mesajlar: PushMessage[] = [];
  const gonderilen: string[] = [];
  const atlanan: { id: string; sebep: string }[] = [];

  for (const row of rows) {
    const cihazlar = tokensByUser.get(row.user_id) ?? [];

    // Cihazi olmayan biri icin bekletmenin anlami yok: her turda yeniden
    // okunup her turda atlanirdi. Isaretlenip kapatiliyor.
    if (cihazlar.length === 0) {
      atlanan.push({ id: row.id, sebep: "no_token" });
      continue;
    }

    const pref = prefByUser.get(row.user_id);
    const timezone = pref?.timezone ?? "Europe/Istanbul";
    const from = pref?.quiet_from ?? 23;
    const to = pref?.quiet_to ?? 8;

    if (sessizMi(yerelSaat(simdi, timezone), from, to)) {
      // Isaretlenmiyor: sessizlik bitince bir sonraki turda gonderilecek.
      continue;
    }

    const actor = row.actor_id ? profileById.get(row.actor_id) ?? null : null;
    const { title, body, url } = buildMessage(
      row,
      actor?.display_name ?? null,
      actor?.username ?? null,
    );

    for (const token of cihazlar) {
      mesajlar.push({ to: token, title, body, data: { url, notificationId: row.id } });
    }
    gonderilen.push(row.id);
  }

  let olenJetonlar: { token: string; error: string }[] = [];

  if (mesajlar.length > 0) {
    const sonuclar = await sendExpoPush(mesajlar);
    olenJetonlar = sonuclar
      .filter((s) => !s.ok && isDeadToken(s.error))
      .map((s) => ({ token: s.token, error: s.error ?? "DeviceNotRegistered" }));
  }

  // Olu jetonlar kapatiliyor. Silmek yerine isaretlemek, ayni jetonun her
  // turda yeniden denenmesini engelliyor ve nedeni gorunur birakiyor.
  for (const olu of olenJetonlar) {
    await supabase
      .from("push_tokens")
      .update({
        disabled_at: simdi.toISOString(),
        last_error: olu.error,
        updated_at: simdi.toISOString(),
      })
      .eq("token", olu.token);
  }

  // Gonderilenler isaretleniyor. Expo bir mesaji reddettiginde bile satir
  // isaretleniyor: gecici bir hata icin sonsuza kadar yeniden denemek,
  // kisiye gecikmis bir bildirim yigini gondermek demek.
  if (gonderilen.length > 0) {
    await supabase
      .from("notifications")
      .update({ pushed_at: simdi.toISOString() })
      .in("id", gonderilen);
  }

  if (atlanan.length > 0) {
    await supabase
      .from("notifications")
      .update({ pushed_at: simdi.toISOString(), push_skip_reason: "no_token" })
      .in(
        "id",
        atlanan.map((a) => a.id),
      );
  }

  return apiSuccess({
    pending: rows.length,
    sent: gonderilen.length,
    messages: mesajlar.length,
    skipped: atlanan.length,
    disabled: olenJetonlar.length,
  });
}
