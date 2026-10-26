import { cookies } from "next/headers";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import {
  OTURUM_KURABIYESI,
  OTURUM_OMRU_SN,
  oturumDegeriUret,
  sifreDogru,
} from "@/lib/admin/oturum";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// /admin girişi ve çıkışı.
//
// Deneme sınırı şifre tahminine karşı: on beş dakikada sekiz deneme. Şifreyi
// bilen kişi için hiç fark edilmiyor, tahmin eden için yılları buluyor.

export async function POST(request: Request) {
  const sinir = await enforceRateLimit({
    request,
    action: "admin_giris",
    max: 8,
    windowSeconds: 15 * 60,
  });
  if (!sinir.ok) {
    return apiFailure("RATE_LIMITED", "Çok fazla deneme. Biraz sonra tekrar dene.", 429);
  }

  const govde = (await request.json().catch(() => null)) as { sifre?: unknown } | null;
  const sifre = typeof govde?.sifre === "string" ? govde.sifre : "";

  if (!sifreDogru(sifre)) {
    return apiFailure("WRONG_PASSWORD", "Şifre yanlış.", 401);
  }

  const deger = oturumDegeriUret();
  if (!deger) {
    return apiFailure("NOT_CONFIGURED", "Sunucuda CRON_SECRET tanımlı değil.", 503);
  }

  const depo = await cookies();
  depo.set(OTURUM_KURABIYESI, deger, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: OTURUM_OMRU_SN,
  });
  return apiSuccess({ ok: true });
}

export async function DELETE() {
  const depo = await cookies();
  depo.delete(OTURUM_KURABIYESI);
  return apiSuccess({ ok: true });
}
