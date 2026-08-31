import { createPublicSupabaseClient } from "@/lib/supabase/public";

// Mobil istemcinin kimliginin dogrulanmasi.
//
// Uygulama tarayici degil: cerez yok, Authorization basliginda bir Supabase
// erisim jetonu var. Jetonun sahibini bulmanin tek dogru yolu Supabase'e
// sormak -- JWT'yi kendimiz cozup "sub" alanini okumak, imzayi dogrulamadigi
// icin herkesin herkes adina istek atmasi demek olurdu.
//
// Anon istemci kullaniliyor, service role degil: dogrulama isi anon anahtarla
// yapilabiliyor ve service role'u kullanicidan gelen bir jetona yaklastirmak
// icin hicbir sebep yok.

export type Viewer = { id: string };

export async function viewerFromRequest(request: Request): Promise<Viewer | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token || token.length > 4096) return null;

  const supabase = createPublicSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;

  return { id: data.user.id };
}
