import { apiFailure, apiSuccess } from "@/lib/api/response";
import { isMissingTableError } from "@/lib/api/db-errors";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

// Raporun ikinci kapısı.
//
// Teslimat tek kanaldan yapılıyordu: e-posta. O mail spam'e düşerse, adres
// yanlış yazıldıysa ya da müşteri postayı sildiyse elinde hiçbir şey kalmıyor —
// parasını ödemiş, ürününe erişemiyor. Tek çaresi destek yazmak oluyordu.
//
// Kapıyı iki bilgi açıyor: sipariş numarası ve doğum tarihi. Numara tek başına
// yeterli değil çünkü müşteriye gösterilen, ekran görüntüsüne düşen bir dize;
// doğum tarihi onu bilmeyenin elinde olmayan ikinci parça. Numara zaten 30
// harflik alfabeden 6 hane (~729 milyon olasılık); hız sınırı da deneme yoluyla
// bulmayı imkânsız hâle getiriyor.
//
// Bulunamayan sorguya "sipariş yok" denmez, "eşleşmedi" denir: hangi numaranın
// var olduğunu doğrulamak, kimlik doğrulaması olmayan bir uçta sızıntıdır.

const CODE_PATTERN = /^AST-[A-Z0-9]{6}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type Row = {
  access_token: string | null;
  report_json: unknown;
  status: string;
  delivered_at: string | null;
};

export async function POST(request: Request) {
  const limit = await enforceRateLimit({
    request,
    action: "natal_report_find",
    max: 10,
    windowSeconds: 10 * 60,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok fazla deneme yaptın. Birazdan tekrar dene.", 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiFailure("INVALID_BODY", "İstek okunamadı.", 400);
  }

  const raw = (body ?? {}) as { referenceCode?: unknown; birthDate?: unknown };
  const code = String(raw.referenceCode ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  const birthDate = String(raw.birthDate ?? "").trim();

  const normalized = code.startsWith("AST-") ? code : `AST-${code}`;
  if (!CODE_PATTERN.test(normalized)) {
    return apiFailure(
      "INVALID_INPUT",
      "Sipariş numarası AST- ile başlayan altı karakterden oluşur. Örnek: AST-K7M2QP",
      400,
    );
  }
  if (!DATE_PATTERN.test(birthDate)) {
    return apiFailure("INVALID_INPUT", "Doğum tarihini gün/ay/yıl olarak seç.", 400);
  }

  const db = createAdminSupabaseClient();
  if (!db) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const { data, error } = await db
    .from("natal_orders")
    .select("access_token,report_json,status,delivered_at")
    .eq("reference_code", normalized)
    .eq("birth_date", birthDate)
    .maybeSingle();

  if (error && isMissingTableError(error)) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  if (error || !data) {
    return apiSuccess({
      state: "unmatched" as const,
      message:
        "Bu numara ve doğum tarihiyle eşleşen bir sipariş bulamadık. Numarayı sipariş " +
        "sonrası gösterilen ekrandan ya da ödeme e-postandan kontrol edebilirsin.",
    });
  }

  const row = data as Row;

  if (row.status === "pending") {
    return apiSuccess({
      state: "unpaid" as const,
      message:
        "Siparişin duruyor ama henüz ödendi olarak işaretlenmemiş. Ödemeyi yaptıysan " +
        "yapman gereken bir şey yok: doğrulandığı anda raporun yazılır ve e-postana " +
        "gelir. Uzun sürdüğünü düşünüyorsan bize yaz, elle tamamlayalım.",
    });
  }

  if (!row.access_token || !row.report_json) {
    return apiSuccess({
      state: "preparing" as const,
      message:
        "Ödemen alınmış, raporun yazılıyor. Hazır olduğunda e-postana gelir — bu sayfayı " +
        "birkaç dakika sonra tekrar deneyebilirsin.",
    });
  }

  return apiSuccess({
    state: "ready" as const,
    url: `/rapor/${row.access_token}`,
    deliveredAt: row.delivered_at,
  });
}
