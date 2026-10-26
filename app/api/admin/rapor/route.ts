import { randomBytes, randomInt } from "node:crypto";
import { adminOturumuVar } from "@/lib/admin/oturum";
import { describeDbError, isMissingColumnError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { buildNatalChart } from "@/lib/astrology/natal";
import { parseNatalRequest, parsePartnerRequest } from "@/lib/astrology/natal-request";
import { cronSecret, orderNotifyEmail, publicSiteUrl, supportEmail } from "@/lib/config/env";
import { signNameTr } from "@/lib/content/astro-basics";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

// Satıcının kendi eliyle, ödemesiz rapor açtığı uç (/admin).
//
// Instagram mesajından satılan analiz buradan üretiliyor. Satır, ödemesi
// alınmış bir sipariş gibi doğrudan 'paid' yazılıyor ve sitenin normal teslim
// hattına bırakılıyor: aynı model, aynı doğrulayıcı, aynı PDF. Ayrı bir üretim
// yolu yazmak, satılan iki ürünün zamanla birbirinden ayrışması demekti.
//
// Üretim yarım dakikaya yakın sürüyor ve senkron fonksiyonun ömrünü aşabiliyor;
// bu yüzden burada beklenmiyor. /api/natal/fulfil tetiklenip bırakılıyor (kendi
// çağrısı olarak sürüyor), panel durumu GET ile soruyor ve olmazsa beş dakikalık
// süpürge aynı satırı yeniden deniyor.
//
// Satırın satıcıdan geldiği `note` alanından okunuyor; tutarı yok (ödeme
// mesajda konuşuluyor) ve atıf sütunları boş, yani hiçbir videonun satışı gibi
// sayılmıyor.

const NOT = "admin";

// lib/orders/siparis-kodu.ts ile aynı alfabe: kod sesli okunup yeniden yazılıyor.
const ALFABE = "ABCDEFGHJKLMNPQRTUVWXYZ2346789";

function kodUret() {
  let govde = "";
  for (let i = 0; i < 6; i += 1) govde += ALFABE[randomInt(ALFABE.length)];
  return `AST-${govde}`;
}

function adlarAyrik(a: string, b: string) {
  const sol = a.trim().toLocaleLowerCase("tr");
  const sag = b.trim().toLocaleLowerCase("tr");
  return sol.length >= 2 && sag.length >= 2 && sol !== sag && !sol.includes(sag) && !sag.includes(sol);
}

const raporAdresi = (token: string) => `${publicSiteUrl.replace(/\/$/, "")}/rapor/${token}`;

export async function POST(request: Request) {
  if (!(await adminOturumuVar())) {
    return apiFailure("UNAUTHORIZED", "Oturum kapalı. Şifreyle yeniden gir.", 401);
  }

  const govde = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!govde) return apiFailure("INVALID_BODY", "İstek okunamadı.", 400);

  const iliski = govde.urun === "synastry";
  const ad = String(govde.ad ?? "").trim().slice(0, 80);

  const kisi = parseNatalRequest(govde);
  if (!kisi.ok) return apiFailure("INVALID_INPUT", kisi.message, 400);

  let partnerAdi = "";
  let partner = null;
  if (iliski) {
    const sonuc = parsePartnerRequest(govde);
    if (!sonuc.ok) return apiFailure("INVALID_INPUT", sonuc.message, 400);
    partner = sonuc.value;
    partnerAdi = String(govde.partnerName ?? "").trim().slice(0, 80);
    // Rapor her cümlede kimin gezegeninden söz ettiğini isimle söylüyor ve
    // doğrulayıcı da onu isimden okuyor.
    if (!adlarAyrik(ad, partnerAdi)) {
      return apiFailure("INVALID_INPUT", "İki kişiye birbirinden farklı iki isim yaz.", 400);
    }
  }

  // Müşterinin e-postası isteğe bağlı: teslimat mesajdan, bağlantıyla yapılıyor.
  // Boşsa rapor satıcının kendi adresine gidiyor — kaybolmasın diye bir kopya.
  const email = kisi.value.email || orderNotifyEmail || supportEmail;

  const db = createAdminSupabaseClient();
  if (!db) return apiFailure("SERVICE_UNAVAILABLE", "Veritabanı bağlantısı yok.", 503);

  const chart = buildNatalChart({
    year: kisi.value.year,
    month: kisi.value.month,
    day: kisi.value.day,
    hour: kisi.value.hour,
    minute: kisi.value.minute,
    latitude: kisi.value.city.latitude,
    longitude: kisi.value.city.longitude,
    hasBirthTime: kisi.value.hasBirthTime,
  });

  const token = randomBytes(24).toString("hex");
  let kod = "";
  let id = "";
  let adSutunu = true;

  for (let deneme = 0; deneme < 6 && !id; deneme += 1) {
    kod = kodUret();
    const { data, error } = await db
      .from("natal_orders")
      .insert({
        reference_code: kod,
        email,
        birth_date: kisi.value.birthDate,
        birth_time: kisi.value.birthTime,
        birth_city: kisi.value.city.name,
        has_birth_time: kisi.value.hasBirthTime,
        sun_sign: signNameTr[chart.planets[0].sign],
        moon_sign: signNameTr[chart.planets[1].sign],
        rising_sign: kisi.value.hasBirthTime ? signNameTr[chart.ascendant.sign] : null,
        status: "paid",
        amount: null,
        note: NOT,
        access_token: token,
        ...(adSutunu && ad ? { buyer_name: ad } : {}),
        ...(iliski && partner
          ? {
              product: "synastry",
              partner_name: partnerAdi,
              partner_birth_date: partner.birthDate,
              partner_birth_time: partner.birthTime,
              partner_birth_city: partner.city.name,
              partner_has_birth_time: partner.hasBirthTime,
            }
          : {}),
      })
      .select("id")
      .single();

    if (!error && data) {
      id = String(data.id);
      break;
    }
    if (error && isMissingColumnError(error)) {
      if (iliski) {
        return apiFailure("NOT_READY", "Veritabanında ilişki raporu sütunları yok.", 503);
      }
      if (adSutunu) {
        adSutunu = false;
        continue;
      }
    }
    if (error && error.code !== "23505") {
      console.error("admin rapor kaydi acilamadi", {
        scope: "api_admin_rapor",
        error: describeDbError(error, "20260817_natal_orders.sql"),
      });
      return apiFailure("ORDER_FAILED", "Kayıt açılamadı. Birazdan tekrar dene.", 503);
    }
  }

  if (!id) return apiFailure("ORDER_FAILED", "Kayıt açılamadı. Birazdan tekrar dene.", 503);

  uretimiTetikle(request, id);

  return apiSuccess({ id, kod, adres: raporAdresi(token) });
}

/** Üretimi başlatır ve beklemez; süpürge kaçanı yakalıyor. */
function uretimiTetikle(request: Request, id: string) {
  void fetch(new URL("/api/natal/fulfil", request.url), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": cronSecret },
    body: JSON.stringify({ orderId: id }),
    signal: AbortSignal.timeout(2000),
  }).catch(() => {});
}

type Satir = {
  id: string;
  reference_code: string;
  buyer_name?: string | null;
  partner_name?: string | null;
  product?: string | null;
  birth_date: string;
  birth_city: string;
  status: string;
  report_generated_at: string | null;
  report_error: string | null;
  report_attempts: number;
  access_token: string | null;
  created_at: string;
};

function ozet(satir: Satir) {
  return {
    id: satir.id,
    kod: satir.reference_code,
    ad: satir.buyer_name ?? "",
    partner: satir.partner_name ?? "",
    urun: satir.product === "synastry" ? "synastry" : "natal",
    dogum: satir.birth_date,
    sehir: satir.birth_city,
    hazir: Boolean(satir.report_generated_at),
    kaldi: satir.status === "failed",
    hata: satir.report_generated_at ? null : satir.report_error,
    deneme: satir.report_attempts,
    adres: satir.access_token ? raporAdresi(satir.access_token) : null,
    tarih: satir.created_at,
  };
}

const SUTUNLAR =
  "id,reference_code,buyer_name,partner_name,product,birth_date,birth_city,status,report_generated_at,report_error,report_attempts,access_token,created_at";

// ?id=… tek kaydın durumu (panel hazır olana kadar bunu soruyor).
// ?id yoksa son otuz admin kaydı. ?tekrar=… yarım kalan üretimi yeniden tetikler.
export async function GET(request: Request) {
  if (!(await adminOturumuVar())) {
    return apiFailure("UNAUTHORIZED", "Oturum kapalı. Şifreyle yeniden gir.", 401);
  }

  const db = createAdminSupabaseClient();
  if (!db) return apiFailure("SERVICE_UNAVAILABLE", "Veritabanı bağlantısı yok.", 503);

  const adres = new URL(request.url);
  const id = adres.searchParams.get("id")?.trim() ?? "";
  const tekrar = adres.searchParams.get("tekrar") === "1";

  if (id) {
    const { data, error } = await db
      .from("natal_orders")
      .select(SUTUNLAR)
      .eq("id", id)
      .eq("note", NOT)
      .maybeSingle();
    if (error || !data) return apiFailure("NOT_FOUND", "Kayıt bulunamadı.", 404);

    const satir = data as Satir;
    if (tekrar && !satir.report_generated_at) {
      // Hakkı dolup 'failed' kalmış satır süpürgeye bir daha girmiyor; elle
      // yeniden denemek isteyen satıcı için sayaç sıfırlanıyor.
      if (satir.status === "failed" || satir.report_attempts >= 12) {
        await db
          .from("natal_orders")
          .update({ status: "paid", report_attempts: 0, updated_at: new Date().toISOString() })
          .eq("id", satir.id);
      }
      uretimiTetikle(request, satir.id);
    }
    return apiSuccess(ozet(satir));
  }

  const { data, error } = await db
    .from("natal_orders")
    .select(SUTUNLAR)
    .eq("note", NOT)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) return apiFailure("LIST_FAILED", error.message, 503);
  return apiSuccess({ kayitlar: ((data ?? []) as Satir[]).map(ozet) });
}
