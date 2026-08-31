import { apiFailure, apiSuccess } from "@/lib/api/response";
import { describeDbError, isMissingTableError } from "@/lib/api/db-errors";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isExpoPushToken } from "@/lib/push/expo";
import { viewerFromRequest } from "@/lib/push/viewer";

// Cihaz push jetonunun kaydi ve silinmesi.
//
// Mobil uygulama bu uce aylardir istek atiyordu ve uc mevcut degildi: jeton
// hicbir yere yazilmiyor, dolayisiyla hicbir push gonderilemiyordu. Cagri
// try/catch icinde oldugu icin de kimse fark etmiyordu.
//
// POST giriste ve her jeton yenilenmesinde, DELETE cikista cagriliyor.
// Cikista silmek onemli: telefonu odunc veren ya da satan biri, hesabindan
// ciktiktan sonra bildirim almaya devam ederdi.

const MIGRATION = "20260831_push_notifications.sql";

const PLATFORMS = new Set(["ios", "android", "web", "unknown"]);

type Body = { token?: unknown; platform?: unknown };

async function readBody(request: Request): Promise<Body | null> {
  try {
    return (await request.json()) as Body;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const viewer = await viewerFromRequest(request);
  if (!viewer) return apiFailure("unauthorized", "Oturum doğrulanamadı.", 401);

  const body = await readBody(request);
  const token = typeof body?.token === "string" ? body.token.trim() : "";

  // Bicim kontrolu, gecersiz jetonlarin tabloda birikmesini engelliyor: her
  // gonderim turunde Expo'ya gidip reddedilen bir satir, hem istegi hem
  // gonderim suresini bosuna buyutuyor.
  if (!isExpoPushToken(token)) {
    return apiFailure("invalid_token", "Geçerli bir Expo push jetonu gerekiyor.", 400);
  }

  const rawPlatform = typeof body?.platform === "string" ? body.platform.toLowerCase() : "";
  const platform = PLATFORMS.has(rawPlatform) ? rawPlatform : "unknown";

  const supabase = createAdminSupabaseClient();
  if (!supabase) return apiFailure("unconfigured", "Sunucu yapılandırılmamış.", 503);

  // Jeton birincil anahtar oldugu icin upsert, cihaz el degistirdiginde
  // sahipligi kendiliginden devrediyor: ayni telefondan baska bir hesaba
  // girildiginde eski sahibin bildirimleri o cihaza gitmiyor.
  const { error } = await supabase.from("push_tokens").upsert(
    {
      token,
      user_id: viewer.id,
      platform,
      disabled_at: null,
      last_error: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "token" },
  );

  if (error) {
    // Jeton loglanmiyor: jetonun kendisi bir sir, eline gecen o cihaza
    // bildirim gonderebiliyor.
    console.error("push token kaydedilemedi", {
      scope: "api_me_push",
      reason: describeDbError(error, MIGRATION),
    });
    return apiFailure(
      isMissingTableError(error) ? "migration_missing" : "db_error",
      "Bildirim kaydı yapılamadı.",
      503,
    );
  }

  return apiSuccess({ registered: true });
}

export async function DELETE(request: Request) {
  const viewer = await viewerFromRequest(request);
  if (!viewer) return apiFailure("unauthorized", "Oturum doğrulanamadı.", 401);

  const body = await readBody(request);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!isExpoPushToken(token)) {
    return apiFailure("invalid_token", "Geçerli bir Expo push jetonu gerekiyor.", 400);
  }

  const supabase = createAdminSupabaseClient();
  if (!supabase) return apiFailure("unconfigured", "Sunucu yapılandırılmamış.", 503);

  // user_id kosulu, baskasinin jetonunu silmeyi imkansiz kiliyor: jeton
  // metnini ele geciren biri, o cihazin bildirimlerini kapatamiyor.
  const { error } = await supabase
    .from("push_tokens")
    .delete()
    .eq("token", token)
    .eq("user_id", viewer.id);

  if (error) {
    console.error("push token silinemedi", {
      scope: "api_me_push",
      reason: describeDbError(error, MIGRATION),
    });
    return apiFailure("db_error", "Bildirim kaydı silinemedi.", 503);
  }

  return apiSuccess({ removed: true });
}
