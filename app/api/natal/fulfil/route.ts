import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { apiFailure, apiSuccess } from "@/lib/api/response";
import { fulfilOrder, listOrdersAwaitingReport } from "@/lib/report/fulfil";
import { isAuthorizedCronRequest } from "@/lib/social/cron-auth";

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
  const isCron = isAuthorizedCronRequest(request);
  const admin = isCron ? null : await verifyAdminApiAccess("admin");

  if (!isCron && !admin) {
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
  const pending = await listOrdersAwaitingReport(5);
  const results = [];
  for (const id of pending) {
    results.push(await fulfilOrder(id));
  }

  return apiSuccess({
    processed: results.length,
    delivered: results.filter((r) => r.ok && !r.skipped).length,
    failed: results.filter((r) => !r.ok).length,
  });
}
