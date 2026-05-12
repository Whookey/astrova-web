import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ users: [] }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ users: [] }, { status: 401 });

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ users: [] });

  const { data, error } = await supabase.rpc("search_profiles", { p_query: q, p_limit: 20 });
  if (error) return NextResponse.json({ error: "Arama sırasında bir sorun oluştu." }, { status: 400 });

  const users = (Array.isArray(data) ? data : []).filter((row) => String(row.id ?? "") !== user.id);
  return NextResponse.json({ users });
}

