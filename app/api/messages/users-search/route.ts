import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit, rateLimitedResponse } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ users: [] });

  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ users: [] }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ users: [] }, { status: 401 });

  // Each call runs the search_profiles RPC. The recipient picker is debounced
  // client-side, but the endpoint has to defend itself too — 90/min is well
  // above what typing can produce and still caps scripted profile harvesting.
  const limit = await enforceRateLimit({
    request,
    action: "dm_user_search",
    max: 90,
    windowSeconds: 60,
    supabase,
    userId: auth.user.id,
  });
  if (!limit.ok) {
    return rateLimitedResponse(limit.retryAfterSeconds);
  }

  const { data, error } = await supabase.rpc("search_profiles", { p_query: q, p_limit: 20 });
  if (error) {
    return NextResponse.json({ error: "Arama sırasında bir sorun oluştu." }, { status: 400 });
  }

  const filtered = (Array.isArray(data) ? data : []).filter((row) => String(row.id ?? "") !== auth.user?.id);
  return NextResponse.json({ users: filtered });
}

