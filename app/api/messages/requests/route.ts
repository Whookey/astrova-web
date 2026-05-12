import { NextResponse } from "next/server";
import { getMessagingCapabilities, getPendingMessageRequests } from "@/lib/queries/messages";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ requests: [], enabled: false }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ requests: [], enabled: false }, { status: 401 });

  const capabilities = await getMessagingCapabilities();
  if (!capabilities.requestsEnabled) {
    return NextResponse.json({ requests: [], enabled: false });
  }

  const requests = await getPendingMessageRequests(30);
  return NextResponse.json({ requests, enabled: true });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Ba�lant� kurulamad�." }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Giri� yapmal�s�n." }, { status: 401 });

  const capabilities = await getMessagingCapabilities();
  if (!capabilities.requestsEnabled) {
    return NextResponse.json({ error: "Mesaj istekleri �u anda kullan�lam�yor." }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    requestId?: string;
    action?: "accept" | "delete";
  };

  const requestId = String(body.requestId ?? "").trim();
  const action = body.action;

  if (!requestId || (action !== "accept" && action !== "delete")) {
    return NextResponse.json({ error: "Ge�ersiz istek." }, { status: 400 });
  }

  if (action === "accept") {
    const { data, error } = await supabase.rpc("accept_message_request_secure", { p_request_id: requestId });
    if (error) return NextResponse.json({ error: "Mesaj iste�i kabul edilemedi." }, { status: 400 });
    return NextResponse.json({ ok: true, conversationId: String(data) });
  }

  const { error } = await supabase.rpc("delete_message_request_secure", { p_request_id: requestId });
  if (error) return NextResponse.json({ error: "Mesaj iste�i silinemedi." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
