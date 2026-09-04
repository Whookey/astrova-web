import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isMissingColumnError, isMissingTableError } from "@/lib/api/db-errors";
import { cronSecret, orderNotifyEmail } from "@/lib/config/env";
import { renderOrderNotificationEmail } from "@/lib/email/natal-report";
import { sendEmail } from "@/lib/email/resend";
import { dogumEtiketi } from "./dogum-etiketi";

// Turning a payment notification into a paid order, once, whatever door it
// came through.
//
// Shopier has three of those doors — hosted-checkout callback, App Store
// webhook, and the Otomatik Sipariş Bildirimi (OSB) — and which ones a seller
// has depends on their account, not on their code. What happens after the
// signature checks out is identical in all three, so it lives here rather than
// being written once per route and drifting apart. The routes differ only in
// how they verify who is calling and what they must answer.
//
// Dördüncü kapı imzalı bir bildirim değil, satıcının kendi tıklaması
// (app/api/natal/onay). iyzico'nun link yöntemi hiçbir bildirim göndermiyor,
// o yüzden orada "ödeme geldi" diyen tek tanık satıcı. Kapının nasıl
// doğrulandığı değişiyor; arkasındaki iş değişmiyor -- ve tam olarak bu yüzden
// o rota da kendi teslimat kodunu yazmıyor, buraya geliyor. Yazsaydı, iki
// teslimat yolundan yalnızca birinde düzeltilen bir kenar durum (iki kez
// tıklama, yarım kalan rapor, satıcı bildirimi) diğerinde durmaya devam
// ederdi.

export type ClaimOutcome = "delivered" | "already" | "unmatched" | "unavailable";

type Matched = { id: string; status: string; email: string | null };

const SELECTION = "id,status,reference_code,email";

/**
 * Satıcıya "ödeme alındı" haberini yollar.
 *
 * Bilerek burada, sipariş satırı yazılırken değil. Eski yerinde bu posta
 * alıcı daha ödeme sayfasına gitmeden düşüyordu, yani ödenmeyen her deneme de
 * bir "yeni sipariş" başlığı üretiyordu. Kutuda satış olmayan başlık birikince
 * hepsi okunmaz olur -- gerçek satışınki de.
 *
 * Ödeme akışını asla düşürmez: para çoktan alınmış, bir e-posta hatası bunu
 * geri almaz. Hatalar yutuluyor, çağrı beklenmiyor.
 */
async function satisBildir(
  db: NonNullable<ReturnType<typeof createAdminSupabaseClient>>,
  orderId: string,
  paymentRef: string,
  scope: string,
): Promise<void> {
  if (!orderNotifyEmail) return;

  const { data, error } = await db
    .from("natal_orders")
    .select(
      "reference_code,email,birth_date,birth_time,birth_city,has_birth_time," +
        "sun_sign,moon_sign,rising_sign,product," +
        "partner_name,partner_birth_date,partner_birth_time,partner_birth_city",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (error || !data) {
    console.warn("satış bildirimi: sipariş okunamadı", { scope, orderId });
    return;
  }

  const row = data as unknown as Record<string, string | boolean | null>;
  const isSynastry = row.product === "synastry";

  const { html, text } = renderOrderNotificationEmail({
    referenceCode: String(row.reference_code ?? ""),
    email: String(row.email ?? "—"),
    birthLabel: dogumEtiketi(row.birth_date as string | null, row.birth_time as string | null),
    cityName: String(row.birth_city ?? "—"),
    hasBirthTime: row.has_birth_time !== false,
    sunSign: String(row.sun_sign ?? "—"),
    moonSign: String(row.moon_sign ?? "—"),
    risingSign: (row.rising_sign as string | null) ?? null,
    partner: isSynastry
      ? {
          name: String(row.partner_name ?? "—"),
          birthLabel: dogumEtiketi(
            row.partner_birth_date as string | null,
            row.partner_birth_time as string | null,
          ),
          cityName: String(row.partner_birth_city ?? "—"),
        }
      : null,
    paymentRef: paymentRef || null,
  });

  const sonuc = await sendEmail({
    to: orderNotifyEmail,
    subject: `💰 Satış — ${isSynastry ? "İlişki raporu" : "Doğum haritası"} — ${row.reference_code}`,
    html,
    text,
  });

  if (!sonuc.ok) {
    console.warn("satış bildirimi gönderilemedi", { scope, orderId, reason: sonuc.reason });
  }
}

/**
 * Finds the order a payment belongs to.
 *
 * Three tiers now, and only the first is exact. The reference code was minted
 * when the birth data was stored and travels through checkout — but a buyer who
 * reached the Shopier product page from anywhere else carries no code at all,
 * and their payment would otherwise sit unmatched forever. So the email is the
 * fallback, matched against the newest order still waiting for payment.
 *
 * İkinci ürün bu fallback'i tek başına yetersiz bıraktı: aynı adresin hem doğum
 * haritası hem ilişki raporu için bekleyen siparişi olabilir ve "en yenisi"
 * yanlış olanı seçebilir. Ödeme bildirimi Shopier'in ürün numarasını taşıyorsa
 * hangi ürünün satıldığı biliniyor demektir, o yüzden önce ürünü eşleşen
 * bekleyen sipariş aranıyor. Ürün bilinmiyorsa ya da o üründe bekleyen sipariş
 * yoksa eski davranışa dönülüyor — gerçek bir ödemeyi eşleştirmemektense
 * tahmin etmek yeğdir.
 *
 * The fallback is still a guess, and it is worth naming what it can get wrong:
 * two people sharing an inbox, or one person ordering twice without paying the
 * first time, and the older chart is the one that stays pending. That is the
 * price of selling through a plain product link, and it is why the reference
 * code is shown to the buyer at checkout.
 */
async function findOrder(
  db: NonNullable<ReturnType<typeof createAdminSupabaseClient>>,
  referenceCode: string | null,
  email: string,
  product: "natal" | "synastry" | null,
): Promise<{ order: Matched | null; tableMissing: boolean }> {
  if (referenceCode) {
    const { data, error } = await db
      .from("natal_orders")
      .select(SELECTION)
      .eq("reference_code", referenceCode)
      .maybeSingle();

    if (error && isMissingTableError(error)) return { order: null, tableMissing: true };
    if (data) return { order: data as Matched, tableMissing: false };
  }

  if (!email) return { order: null, tableMissing: false };

  if (product) {
    const { data, error } = await db
      .from("natal_orders")
      .select(SELECTION)
      .eq("email", email)
      .eq("status", "pending")
      .eq("product", product)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error && isMissingTableError(error)) return { order: null, tableMissing: true };
    // Sütun henüz yoksa (migration çalışmadan önce) tek ürün var demektir ve
    // aşağıdaki ürünsüz sorgu zaten doğru cevabı verir.
    if (error && !isMissingColumnError(error)) {
      console.warn("payment notification: product-scoped lookup failed", {
        error: error.message,
      });
    }
    if (data) return { order: data as Matched, tableMissing: false };
  }

  const { data, error } = await db
    .from("natal_orders")
    .select(SELECTION)
    .eq("email", email)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error && isMissingTableError(error)) return { order: null, tableMissing: true };
  if (data) return { order: data as Matched, tableMissing: false };

  // Üçüncü kademe: adresi henüz boş olan bekleyen sipariş.
  //
  // Alıcı e-postasını yalnızca Shopier'in sayfasında yazıyor, bizim formumuzda
  // değil — bu yüzden sipariş satırı adressiz doğuyor ve yukarıdaki iki sorgu
  // onu bulamıyor. Bu kademe olmasaydı adres sormayan her satış "eşleşmedi"
  // diye kalırdı.
  //
  // Tahmin olduğu açık: aynı anda iki kişi sipariş verirse yanlış harita
  // eşleşebilir. Pencere iki saat, çünkü ödeme sayfasında iki saat oyalanan bir
  // alıcı, sonraki birinin siparişini kapmasın. Sonuç günlüğe yazılıyor.
  const pencere = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  let adressiz = db
    .from("natal_orders")
    .select(SELECTION)
    .is("email", null)
    .eq("status", "pending")
    .gte("created_at", pencere);
  if (product) adressiz = adressiz.eq("product", product);

  const { data: bos, error: bosHata } = await adressiz
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (bosHata && isMissingTableError(bosHata)) return { order: null, tableMissing: true };
  if (bos) {
    console.info("payment notification: adressiz bekleyen siparise baglandi", {
      orderId: (bos as Matched).id,
      product,
    });
    return { order: bos as Matched, tableMissing: false };
  }

  return { order: null, tableMissing: false };
}

/**
 * True when this exact payment has already been turned into an order.
 *
 * Without this, a redelivered notification looks like a payment for a chart we
 * cannot find. The first notification moves the row from `pending` to `paid`,
 * and the email fallback only ever searches `pending` rows — so the retry
 * matches nothing and is logged as the one error that means "a human must sort
 * this out". Shopier retries are routine, so that alarm would fire constantly
 * and the seller would learn to ignore the only message worth reading.
 *
 * Matching on the provider's own id answers it exactly. The column is indexed
 * and unique; before its migration is applied the same value is still readable
 * from `note`, which is why the fallback exists rather than the check being
 * skipped on older databases.
 */
async function alreadyHandled(
  db: NonNullable<ReturnType<typeof createAdminSupabaseClient>>,
  paymentRef: string,
  saglayici: string,
): Promise<boolean> {
  if (!paymentRef) return false;

  const { data, error } = await db
    .from("natal_orders")
    .select("id")
    .eq("provider_payment_id", paymentRef)
    .limit(1)
    .maybeSingle();

  if (!error) return Boolean(data);

  // Column before table: both are "missing schema", and the column case is the
  // specific one. Asking the broader question first is how this check came to
  // be silently skipped once already.
  if (isMissingColumnError(error)) {
    const legacy = await db
      .from("natal_orders")
      .select("id")
      .eq("note", `${saglayici}: ${paymentRef}`)
      .limit(1)
      .maybeSingle();
    return Boolean(legacy.data);
  }

  if (isMissingTableError(error)) return false;

  // Any other read failure: say no. A false "already" would silently drop a
  // real payment, while a false "not yet" costs at worst a duplicate log line —
  // the pending-only claim below still prevents a second delivery.
  return false;
}

export type ClaimInput = {
  /** Our own AST-XXXXXX code, when the notification carried one. */
  referenceCode: string | null;
  /** Buyer's address at the provider — the fallback join key. */
  email: string;
  /** The provider's own order or payment id, for reconciliation. */
  paymentRef: string;
  /** Hangi ürün satıldı — Shopier'in ürün numarasından çözülebildiyse. */
  product?: "natal" | "synastry" | null;
  /** Any absolute URL on this deployment; used to reach the fulfil route. */
  requestUrl: string;
  /** Which door this came through, for log lines that can be told apart. */
  scope: string;
  /**
   * Ödemenin alındığı yerin adı — sipariş notuna yazılıyor.
   *
   * Varsayılan "Shopier", çünkü bu satırı yazan üç yol da Shopier'in kendi
   * bildirimleri ve mutabakat notu geriye dönük okunabilir kalmalı: değeri
   * değiştirmek, eski siparişlerin notunu okuyan aramaları bozardı.
   */
  saglayici?: string;
  /**
   * Satıcıya "satış oldu" postası atılsın mı.
   *
   * Yalnızca elle onay yolunda kapanıyor. Orada satıcı zaten iyzico'nun
   * bildirimini görüp düğmeye basmış oluyor; ona aynı satışı üçüncü kez haber
   * vermek, gerçekten okunması gereken postaların arasına gürültü katardı.
   */
  bildir?: boolean;
};

/**
 * Marks the matching order paid and starts report generation.
 *
 * Safe to call twice for the same payment: the update only claims a row that is
 * still `pending`, so a provider retry — or two doors reporting the same sale —
 * finds nothing to claim the second time and returns "already" instead of
 * billing a second model call.
 */
export async function claimPaidOrder({
  referenceCode,
  email,
  paymentRef,
  product = null,
  requestUrl,
  scope,
  saglayici = "Shopier",
  bildir = true,
}: ClaimInput): Promise<ClaimOutcome> {
  const db = createAdminSupabaseClient();
  if (!db) {
    console.error("payment notification could not reach the database", { scope });
    return "unavailable";
  }

  // Asked before searching, because the search cannot tell a redelivery apart
  // from a payment with no matching chart.
  if (await alreadyHandled(db, paymentRef, saglayici)) {
    console.info("payment notification already handled", { scope, paymentRef });
    return "already";
  }

  const { order, tableMissing } = await findOrder(db, referenceCode, email, product);
  if (tableMissing) {
    console.error("payment notification: natal_orders table missing", {
      scope,
      hint: "20260817_natal_orders.sql migration'ı çalıştırılmalı",
    });
    return "unavailable";
  }

  if (!order) {
    // The money arrived and we cannot say whose chart it bought. Loud on
    // purpose: this is the one failure that needs a human, and the details are
    // all recoverable from the Shopier dashboard.
    console.error("payment notification matched no order", {
      scope,
      referenceCode,
      paymentRef,
    });
    return "unmatched";
  }

  // Already handled — a retry, or the buyer refreshing the return page.
  if (order.status !== "pending") return "already";

  // Shopier's own id goes in its own column as well as the note. The note is
  // for a human reading the admin panel; the column is what makes reconciling a
  // payout against orders a query rather than a text search.
  const claim = {
    status: "paid",
    note: paymentRef ? `${saglayici}: ${paymentRef}` : null,
    updated_at: new Date().toISOString(),
    // Sipariş adressiz açılmış olabilir; teslimat adresi ödeme bildiriminden
    // geliyor. Var olan bir adresin üzerine yazılmıyor: alıcı raporu bir
    // adrese isteyip ödemeyi başka bir kartla/adresle yapmış olabilir ve
    // istediği adres onun yazdığıdır.
    ...(order.email ? {} : { email: email || null }),
  };

  let { error } = await db
    .from("natal_orders")
    .update({ ...claim, provider_payment_id: paymentRef || null })
    .eq("id", order.id)
    // Only claim a row still pending, so two concurrent notifications for the
    // same order cannot both trigger fulfilment.
    .eq("status", "pending");

  // Code deployed ahead of 20260822_natal_order_buyer.sql. A real payment must
  // never be dropped over a column that has not been added yet, so the claim is
  // retried without it — the note still carries the id, just unindexed.
  if (error && isMissingColumnError(error)) {
    console.warn("payment notification: provider_payment_id column missing", {
      scope,
      hint: "20260822_natal_order_buyer.sql migration'ı çalıştırılmalı",
    });
    ({ error } = await db
      .from("natal_orders")
      .update(claim)
      .eq("id", order.id)
      .eq("status", "pending"));
  }

  if (error) {
    console.error("payment notification could not mark order paid", {
      scope,
      error: error.message,
    });
    return "unavailable";
  }

  // Satis bildirimi. Buraya yalnizca imzasi dogrulanmis bir odeme
  // bildirimiyle, ve satir 'pending' iken tek seferde gelinebiliyor -- yani
  // kutuya dusen her satir bir satis ve hicbiri iki kez dusmuyor.
  if (bildir) {
    void satisBildir(db, order.id, paymentRef, scope).catch(() => {});
  }

  // Fire and abandon: writing a report takes a minute or more, while a
  // notification must be answered in seconds and a buyer may be sitting in
  // front of a redirect. The route carries on as its own invocation once this
  // request disconnects, and the sweep in netlify/functions/deliver-reports.mts
  // re-runs anything that never finished.
  void fetch(new URL("/api/natal/fulfil", requestUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": cronSecret },
    body: JSON.stringify({ orderId: order.id }),
    signal: AbortSignal.timeout(2000),
  }).catch(() => {});

  return "delivered";
}
