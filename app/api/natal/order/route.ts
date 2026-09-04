import { randomInt } from "node:crypto";
import { atifOku } from "@/lib/analytics/atif-kurabiyesi";
import { describeDbError, isMissingColumnError } from "@/lib/api/db-errors";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { buildNatalChart } from "@/lib/astrology/natal";
import {
  parseNatalRequest,
  parsePartnerRequest,
  type ParsedBirth,
} from "@/lib/astrology/natal-request";
import {
  elleOnayGerekiyor,
  natalReportCheckoutUrl,
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  natalReportPriceAmount,
  odemeSaglayici,
  orderNotifyEmail,
  shopierApiKey,
  shopierApiSecret,
  shopierCallbackUrl,
  shopierPaymentApiEnabled,
  shopierWebsiteIndex,
  synastryReportCheckoutUrl,
  synastryReportEnabled,
  synastryReportPrice,
  synastryReportPriceAmount,
} from "@/lib/config/env";
import { signNameTr } from "@/lib/content/astro-basics";
import { renderPendingOrderEmail } from "@/lib/email/natal-report";
import { sendEmail } from "@/lib/email/resend";
import { dogumEtiketi } from "@/lib/orders/dogum-etiketi";
import { siparisKoduYaz } from "@/lib/orders/siparis-kurabiyesi";
import { teslimOnayBaglantisi } from "@/lib/orders/teslim-onayi";
import { buildShopierCheckout, splitFullName } from "@/lib/payments/shopier";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Records an intent to buy a paid report and hands back a reference code.
//
// Checkout itself happens on the provider's site. What the provider cannot tell
// us is whose chart was bought — its notification carries an amount and an
// address — so the birth data is stored here first and the buyer carries the
// code across. That code is the join key between a payment and a chart.
//
// The row is written before payment deliberately: pending rows that never
// become paid are abandoned checkouts, and that number is the difference
// between "nobody wants this" and "the checkout is broken".
//
// İki ürün var: doğum haritası raporu ve ilişki raporu. Ayrı bir uç nokta
// açılmadı çünkü hız sınırı, referans kodu üretimi, satıcı bildirimi ve ödeme
// formunun imzalanması ikisinde de birebir aynı; ayrılan tek şey kaç kişinin
// doğum verisinin doğrulandığı ve hangi fiyatın yazıldığı.

// No 0/O/1/I/5/S: the code gets read aloud and retyped.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRTUVWXYZ2346789";

function generateReferenceCode() {
  let body = "";
  for (let i = 0; i < 6; i += 1) {
    body += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `AST-${body}`;
}

/**
 * İki ad birbirinden ayırt edilebiliyor mu.
 *
 * Rapor her cümlede kimin gezegeninden söz ettiğini yazmak zorunda ve
 * doğrulayıcı da bunu isimden okuyor. İki kişi aynı adı taşıyorsa — ya da biri
 * diğerinin içinde geçiyorsa ("Ali" / "Ali Can") — hiçbir cümlenin sahibi
 * çözülemez ve denetim sessizce kapanır. Satıştan önce sormak, teslim edilmiş
 * bir raporu denetimsiz bırakmaktan iyidir.
 */
function namesAreDistinct(a: string, b: string) {
  const left = a.trim().toLocaleLowerCase("tr");
  const right = b.trim().toLocaleLowerCase("tr");
  if (left.length < 2 || right.length < 2) return false;
  return left !== right && !left.includes(right) && !right.includes(left);
}

export async function POST(request: Request) {
  const limit = await enforceRateLimit({
    request,
    action: "natal_report_order",
    max: 6,
    windowSeconds: 15 * 60,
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

  const rawBody = body as Record<string, unknown>;
  const product = String(rawBody.product ?? "natal") === "synastry" ? "synastry" : "natal";
  const isSynastry = product === "synastry";

  if (isSynastry ? !synastryReportEnabled : !natalReportEnabled) {
    return apiFailure(
      "NOT_FOR_SALE",
      isSynastry
        ? "İlişki analizi şu anda satışta değil."
        : "Kişisel analiz şu anda satışta değil.",
      503,
    );
  }

  const parsed = parseNatalRequest(body);
  if (!parsed.ok) {
    return apiFailure("INVALID_INPUT", parsed.message, 400);
  }

  const input = parsed.value;

  // Shopier rejects a payment form with no buyer name, so this is required
  // whenever checkout goes through the API. It is not busywork: the report is
  // written about this person and reads wrong when it never says who.
  //
  // İlişki raporunda ad her koşulda zorunlu, ödeme yolu ne olursa olsun: rapor
  // iki kişiyi birbirinden ancak isimle ayırabiliyor.
  const buyerName = String(rawBody.buyerName ?? "").trim().slice(0, 80);
  const buyerPhone = String(rawBody.buyerPhone ?? "").replace(/[^\d+]/g, "").slice(0, 20);

  if ((shopierPaymentApiEnabled || isSynastry) && buyerName.length < 2) {
    return apiFailure("INVALID_INPUT", "Adını ve soyadını gir.", 400);
  }

  // Ödeme API'si alıcının adresini imzalı formda istiyor ve boş gönderilen bir
  // form reddediliyor. Düz ürün bağlantısında böyle bir zorunluluk yok: adres
  // orada Shopier'in kendi sayfasında alınıyor ve bize ödeme bildirimiyle
  // geliyor, o yüzden bu uçta da sorulmuyor.
  if (shopierPaymentApiEnabled && !input.email) {
    return apiFailure("INVALID_INPUT", "Raporun gönderileceği e-posta adresini gir.", 400);
  }

  let partner: ParsedBirth | null = null;
  let partnerName = "";

  if (isSynastry) {
    const parsedPartner = parsePartnerRequest(body);
    if (!parsedPartner.ok) {
      return apiFailure("INVALID_INPUT", parsedPartner.message, 400);
    }
    partner = parsedPartner.value;

    partnerName = String(rawBody.partnerName ?? "").trim().slice(0, 80);
    if (partnerName.length < 2) {
      return apiFailure("INVALID_INPUT", "İkinci kişinin adını gir.", 400);
    }
    if (!namesAreDistinct(buyerName, partnerName)) {
      return apiFailure(
        "INVALID_INPUT",
        "İki kişiye birbirinden farklı isim gir; rapor kimin ne olduğunu ayırt edebilmeli.",
        400,
      );
    }
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  // An unrecognised city silently becomes İstanbul — the right call for the
  // free chart, where a 400 on a <select> the visitor cannot mistype would be
  // worse than an approximate answer. On a paid order it is not free: the
  // coordinates decide the ascendant, so the buyer would be sold a report for
  // someone else's sky and nothing would say so.
  //
  // The submitted name is still trusted, because refusing the sale over it
  // would turn a stale cached page into lost revenue. But the mismatch is
  // recorded, so a city list that drifts out of step with a deployed client
  // shows up as a log line instead of as quiet refunds.
  const submittedCity = String(rawBody.cityName ?? "").trim();
  if (submittedCity && submittedCity !== input.city.name) {
    console.warn("natal order: city name did not resolve", {
      scope: "api_natal_order",
      submitted: submittedCity,
      usedInstead: input.city.name,
    });
  }

  const chart = buildNatalChart({
    year: input.year,
    month: input.month,
    day: input.day,
    hour: input.hour,
    minute: input.minute,
    latitude: input.city.latitude,
    longitude: input.city.longitude,
    hasBirthTime: input.hasBirthTime,
  });

  const sunSign = signNameTr[chart.planets[0].sign];
  const moonSign = signNameTr[chart.planets[1].sign];
  const risingSign = input.hasBirthTime ? signNameTr[chart.ascendant.sign] : null;

  const priceAmount = isSynastry ? synastryReportPriceAmount : natalReportPriceAmount;

  const atif = await atifOku();

  // Retry on the unique constraint rather than trusting 30^6 to never collide.
  let referenceCode = "";
  let inserted = false;
  // Dropped when the buyer columns turn out not to exist yet — see below.
  let withBuyerColumns = true;
  // Bu siparisi hangi videonun getirdigi. Kurabiyeden okunuyor; yoksa null ve
  // satir atifsiz yaziliyor -- dogrudan gelen bir aliciya uydurma bir kaynak
  // yazmak, videolarin payini oldugundan buyuk gosterirdi.
  //
  // Ayni gerekceyle dusurulebilir: atif, siparisin kendisinden ucuz.
  let withAtifColumns = atif !== null;

  for (let attempt = 0; attempt < 6 && !inserted; attempt += 1) {
    referenceCode = generateReferenceCode();
    const { error } = await admin.from("natal_orders").insert({
      reference_code: referenceCode,
      email: input.email,
      birth_date: input.birthDate,
      birth_time: input.birthTime,
      birth_city: input.city.name,
      has_birth_time: input.hasBirthTime,
      sun_sign: sunSign,
      moon_sign: moonSign,
      rising_sign: risingSign,
      amount: priceAmount,
      currency: natalReportCurrency,
      // Doğum haritasında hiç gönderilmiyor: sütun yoksa varsayılan 'natal'
      // zaten doğru cevap ve migration'ı çalışmamış bir veritabanında sipariş
      // almaya devam ediliyor.
      ...(isSynastry
        ? {
            product: "synastry",
            partner_name: partnerName,
            partner_birth_date: partner!.birthDate,
            partner_birth_time: partner!.birthTime,
            partner_birth_city: partner!.city.name,
            partner_has_birth_time: partner!.hasBirthTime,
          }
        : {}),
      ...(withBuyerColumns
        ? { buyer_name: buyerName || null, buyer_phone: buyerPhone || null }
        : {}),
      ...(withAtifColumns && atif ? atif : {}),
    });

    if (!error) {
      inserted = true;
      break;
    }

    if (isMissingColumnError(error)) {
      // Once atif dusuruluyor. Sira onemli: asagidaki iliski raporu dali bir
      // eksik kolonu "ikinci kisinin verisi yazilamiyor" diye okuyor ve satisi
      // durduruyor. Atif sutunlari migration'dan once deploy edilmisse o dala
      // dusmek, olcum eksikligi yuzunden satisi kapatmak olurdu.
      if (withAtifColumns) {
        console.warn("natal order: atif kolonlari yok, atifsiz yaziliyor", {
          scope: "api_natal_order",
          hint: "20260901_siparis_atif.sql migration calistirilmali",
        });
        withAtifColumns = false;
        continue;
      }

      // İlişki raporunda kolon eksikse ikinci kişinin verisi hiçbir yere
      // yazılamaz demektir — ve o veri olmadan rapor yazılamaz. Siparişi yine
      // de almak, alıcıdan asla teslim edilemeyecek bir şeyin parasını almak
      // olurdu; bu yüzden burada satış durur.
      if (isSynastry) {
        console.error("synastry order: partner columns missing", {
          scope: "api_natal_order",
          hint: "20260828_synastry_orders.sql migration'ı çalıştırılmalı",
        });
        return apiFailure("NOT_FOR_SALE", "İlişki analizi şu anda satışta değil.", 503);
      }

      // Code deployed ahead of 20260822_natal_order_buyer.sql. Losing the
      // buyer's name is worth strictly less than losing the sale, so the row is
      // written without it and the deploy is not a checkout outage.
      if (withBuyerColumns) {
        console.warn("natal order: buyer columns missing, inserting without them", {
          scope: "api_natal_order",
          hint: "20260822_natal_order_buyer.sql migration'ı çalıştırılmalı",
        });
        withBuyerColumns = false;
        continue;
      }
    }

    // 23505 = unique violation on reference_code; anything else is fatal.
    if (error.code !== "23505") {
      console.error("natal order insert failed", {
        scope: "api_natal_order",
        product,
        error: describeDbError(error, "20260817_natal_orders.sql"),
      });
      return apiFailure("ORDER_FAILED", "Sipariş kaydı oluşturulamadı. Birazdan tekrar dene.", 503);
    }
  }

  if (!inserted) {
    return apiFailure("ORDER_FAILED", "Sipariş kaydı oluşturulamadı. Birazdan tekrar dene.", 503);
  }

  // ── Satıcı bildirimi ───────────────────────────────────────────────────
  //
  // Normalde bu satır BURADA GÖNDERİLMEZ. Sipariş satırı alıcı daha ödeme
  // sayfasına gitmeden yazılıyor, yani ödenmeyen her deneme de bir satır
  // bırakıyor; bildirim burada gönderildiğinde gelen kutusundaki "yeni
  // sipariş" başlıklarının çoğu satış olmuyordu ve bir süre sonra hiçbiri
  // okunmaz oldu -- gerçek bir satışınki de. Bu yüzden asıl yeri, ödeme
  // bildiriminin imzası doğrulandıktan sonrası: lib/orders/claim.ts.
  //
  // Tek istisna, imzalı bir ödeme bildiriminin HİÇ GELMEDİĞİ kurulum.
  // iyzico'nun link yönteminde sunucumuza hiçbir şey ulaşmıyor (gerekçesi
  // lib/config/env.ts içinde), yani "ödendi" diyen tek tanık satıcının
  // kendisi. O kurulumda bu postayı göndermemek, siparişi kimsenin bakmadığı
  // bir kuyruğa bırakmak olurdu: ödeme alınır, rapor hiç yazılmaz.
  //
  // Gürültü sorunu ortadan kalkmıyor, yer değiştiriyor. Bu posta bir alarm
  // değil arama listesi: satıcı onu kendiliğinden okumuyor, iyzico'nun satış
  // bildirimi geldiğinde aynı adresi bu kutuda aratıyor. Konu satırı bu yüzden
  // "satış" demiyor -- gerçek satış bildirimi ayrı bir posta ve okunmadan
  // geçilmemesi gereken o.
  //
  // Terk edilen sepetin kendi yolu ayrıca duruyor: reminder_sent_at sütunu ve
  // netlify/functions/remind-orders.mts.
  if (elleOnayGerekiyor && orderNotifyEmail) {
    const fiyatEtiketi = `${isSynastry ? synastryReportPrice : natalReportPrice} ${
      natalReportCurrency === "TRY" ? "₺" : natalReportCurrency
    }`;

    const { html, text } = renderPendingOrderEmail({
      referenceCode,
      email: input.email ?? "",
      birthLabel: dogumEtiketi(input.birthDate, input.hasBirthTime ? input.birthTime : null),
      cityName: input.city.name,
      priceLabel: fiyatEtiketi,
      isSynastry,
      buyerName: buyerName || null,
      onayUrl: teslimOnayBaglantisi(referenceCode),
      saglayici: odemeSaglayici,
    });

    // Beklenmiyor ve hatası yutuluyor: alıcı ödeme sayfasına gitmek üzere ve
    // satıcıya haber verilememesi, onu bekletmek için bir sebep değil. Posta
    // düşerse sipariş yine 'pending' duruyor ve kayıtlardan bulunabiliyor.
    void sendEmail({
      to: orderNotifyEmail,
      subject: `⏳ Sipariş — ${isSynastry ? "İlişki analizi" : "Doğum haritası"} — ${referenceCode}`,
      html,
      text,
    }).catch(() => {});
  }

  // ── Where the buyer goes next ───────────────────────────────────────────
  //
  // Preferred: a signed Shopier form carrying our reference code as
  // `platform_order_id`. Shopier returns that code untouched in the payment
  // notification, so the order is found by equality and the right chart is
  // written every time.
  //
  // The form is built here and posted by the browser rather than being followed
  // as a redirect, because the fields are signed as a set — a GET could not
  // carry them without putting the signature in a URL, where it would end up in
  // history, logs and referrer headers.
  if (shopierPaymentApiEnabled && priceAmount !== null) {
    const { name, surname } = splitFullName(buyerName);
    const checkout = buildShopierCheckout({
      apiKey: shopierApiKey,
      apiSecret: shopierApiSecret,
      websiteIndex: shopierWebsiteIndex,
      platformOrderId: referenceCode,
      productName: isSynastry
        ? "Astrova — İlişki Raporu (PDF)"
        : "Astrova — Detaylı Doğum Haritası Raporu (PDF)",
      amount: priceAmount,
      currency: natalReportCurrency,
      buyerName: name,
      buyerSurname: surname,
      buyerEmail: input.email ?? "",
      buyerPhone: buyerPhone,
      callbackUrl: shopierCallbackUrl,
    });

    await siparisKoduYaz(referenceCode);
    return apiSuccess({ referenceCode, checkout });
  }

  // Fallback: the plain product link, used until the API key pair is issued.
  // The code travels as a query parameter so providers that echo custom fields
  // back (Gumroad, Lemon Squeezy) match it automatically.
  //
  // Shopier is not one of them, and its product page has no order-note field
  // either (checked 28.08.2026) — so on this route the code never reaches the
  // payment and matching falls to the buyer's email address. That is why the
  // handoff screen tells them which address to pay with rather than asking them
  // to carry a code they have nowhere to put. The code is still minted and
  // shown: it is the key to /raporumu-bul and the thing they quote in support.
  const checkout = new URL(isSynastry ? synastryReportCheckoutUrl : natalReportCheckoutUrl);
  checkout.searchParams.set("ref", referenceCode);

  // Kod tarayıcıya yazılıyor: alıcı Shopier'den döndüğünde siparişini hiçbir
  // şey yazmadan bulabilsin diye. Ekranda gösterilmiyor artık.
  await siparisKoduYaz(referenceCode);

  return apiSuccess({
    referenceCode,
    checkoutUrl: checkout.toString(),
  });
}
