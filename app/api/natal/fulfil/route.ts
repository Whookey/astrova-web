import { apiFailure, apiSuccess } from "@/lib/api/response";
import {
  fulfilOrder,
  listOrdersAwaitingDelivery,
  listOrdersAwaitingReport,
  redeliverOrder,
} from "@/lib/report/fulfil";
import { isAuthorizedCronRequest } from "@/lib/api/cron-auth";
import { sikisanSiparisleriBildir } from "@/lib/report/alarm";

// Writes and delivers the report for a paid order.
//
// Slow by nature — a model call plus an email — so callers trigger it and walk
// away. On Netlify the request keeps running as its own invocation after the
// caller disconnects, which is why the admin route fires this with a short
// timeout and does not wait for the answer.
//
// Two callers: the admin panel the moment an order is marked paid, and a
// scheduled sweep that picks up anything the first path missed. fulfilOrder
// claims each row before doing the expensive work, so overlapping calls cannot
// bill twice for the same customer.

export const maxDuration = 300;

export async function POST(request: Request) {
  // Yonetim paneli kaldirildi; bu ucu tetikleyen tek sey zamanlanmis is.
  if (!isAuthorizedCronRequest(request)) {
    return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);
  }

  const body = (await request.json().catch(() => null)) as { orderId?: string } | null;
  const orderId = String(body?.orderId ?? "").trim();

  if (orderId) {
    const result = await fulfilOrder(orderId);
    return result.ok
      ? apiSuccess({ orderId, delivered: !result.skipped, skipped: result.skipped ?? null })
      : apiFailure("FULFIL_FAILED", result.reason, 502);
  }

  // No id: sweep mode. Sequential on purpose — these are model calls, and a
  // burst of them buys nothing when orders arrive one at a time anyway.
  //
  // Teslimat once geliyor: raporu yazilmis ama e-postasi gitmemis satir, model
  // cagrisi gerektirmedigi icin saniyeler suruyor, ve o musteri parasini odemis
  // olup elinde hicbir sey olmayan kisi. Uretim ise fonksiyon butcesinin
  // neredeyse tamamini yiyor -- once uretimi calistirmak, hazir bekleyen bir
  // raporun gonderilmesini bir sonraki tura atiyordu.
  const undelivered = await listOrdersAwaitingDelivery(5);
  const results = [];
  for (const id of undelivered) {
    results.push(await redeliverOrder(id));
  }

  const pending = await listOrdersAwaitingReport(5);
  for (const id of pending) {
    results.push(await fulfilOrder(id));
  }

  // Son adim: bu turda kurtarilamayan siparisleri haber ver.
  //
  // Yukaridaki iki sorgu da `report_attempts < MAX_ATTEMPTS` filtresi tasiyor,
  // yani hakki dolan siparis ikisinden de dusuyor ve bir daha hic denenmiyor.
  // O ana kadar yalnizca bir `console.error` birakiliyordu; parasini odemis
  // birinin siparisi icin bu yeterli degil. Alarm burada, akisin sonunda
  // duruyor ki teslimat bir sey kurtardiysa o siparis listeye hic girmesin.
  const alarm = await sikisanSiparisleriBildir();

  return apiSuccess({
    processed: results.length,
    redelivered: undelivered.length,
    delivered: results.filter((r) => r.ok && !r.skipped).length,
    failed: results.filter((r) => !r.ok).length,
    alarm,
  });
}
