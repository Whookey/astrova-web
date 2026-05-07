import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getPendingMessageRequests } from "@/lib/queries/messages";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ requests: [] }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ requests: [] }, { status: 401 });

  const requests = await getPendingMessageRequests(30);
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Baglanti kurulamadi." }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Giris yapmalisin." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    requestId?: string;
    action?: "accept" | "delete";
  };

  const requestId = String(body.requestId ?? "").trim();
  const action = body.action;

  if (!requestId || (action !== "accept" && action !== "delete")) {
    return NextResponse.json({ error: "Gecersiz istek." }, { status: 400 });
  }

  if (action === "accept") {
    const { data, error } = await supabase.rpc("accept_message_request_secure", { p_request_id: requestId });
    if (error) return NextResponse.json({ error: "Mesaj istegi kabul edilemedi." }, { status: 400 });
    return NextResponse.json({ ok: true, conversationId: String(data) });
  }

  const { error } = await supabase.rpc("delete_message_request_secure", { p_request_id: requestId });
  if (error) return NextResponse.json({ error: "Mesaj istegi silinemedi." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
