import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Register / unregister a Web Push subscription for the current user.
// Backed by the push_subscriptions table added in migration 202605170100.
//
// The browser PushManager produces a PushSubscription JSON that looks like:
//   {
//     endpoint: "https://fcm.googleapis.com/fcm/send/...",
//     keys: { p256dh: "...", auth: "..." }
//   }
//
// We split it across columns so we can index by (user, endpoint) and so the
// fan-out worker can read each row without parsing JSON. Sending push from
// the server still requires VAPID keys + a worker — those are not wired in
// this commit; the table + endpoint exist so the client can begin collecting
// subscriptions.

type PushPayload = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
  userAgent?: string;
};

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ ok: false, error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  const limit = await enforceRateLimit({
    request,
    action: "push_subscribe",
    max: 20,
    windowSeconds: 60 * 60,
    supabase,
    userId: auth.user.id,
  });
  if (!limit.ok) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as PushPayload | null;
  const endpoint = String(body?.endpoint ?? "").trim();
  const p256dh = String(body?.keys?.p256dh ?? "").trim();
  const authKey = String(body?.keys?.auth ?? "").trim();
  const userAgent = String(body?.userAgent ?? request.headers.get("user-agent") ?? "").slice(0, 256);

  if (!endpoint.startsWith("https://") || !p256dh || !authKey) {
    return NextResponse.json({ ok: false, error: "Geçersiz push aboneliği." }, { status: 400 });
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: auth.user.id,
      endpoint,
      p256dh,
      auth_key: authKey,
      user_agent: userAgent,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "user_id,endpoint" },
  );

  if (error) {
    console.error("push subscribe failed", { scope: "api_me_push_post", error: error.message });
    return NextResponse.json({ ok: false, error: "Abonelik kaydedilemedi." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { endpoint?: string } | null;
  const endpoint = String(body?.endpoint ?? "").trim();
  if (!endpoint) return NextResponse.json({ ok: false }, { status: 400 });

  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", auth.user.id)
    .eq("endpoint", endpoint);

  if (error) return NextResponse.json({ ok: false }, { status: 400 });
  return NextResponse.json({ ok: true });
}
