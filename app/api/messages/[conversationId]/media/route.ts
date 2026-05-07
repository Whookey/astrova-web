import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ conversationId: string }> };

function safeExt(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "jpg";
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return ext;
  return "jpg";
}

export async function POST(request: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Baglanti kurulamadi." }, { status: 503 });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Giris yapmalisin." }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Fotograf gonderilemedi." }, { status: 400 });
  }

  const ext = safeExt(file.name);
  const storagePath = `${conversationId}/${auth.user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadError } = await supabase.storage.from("message-media").upload(storagePath, arrayBuffer, {
    contentType: file.type || "image/jpeg",
    upsert: false,
  });

  if (uploadError) {
    console.error("messages media upload failed", {
      conversationId,
      userId: auth.user.id,
      error: uploadError,
    });
    return NextResponse.json({ error: "Fotograf gonderilemedi." }, { status: 400 });
  }

  const clientMessageId = crypto.randomUUID();
  const { data: insertedRows, error: insertError } = await supabase.rpc("send_message_secure", {
    p_conversation_id: conversationId,
    p_body: "Fotograf gonderdi.",
    p_message_type: "image",
    p_post_id: null,
    p_client_message_id: clientMessageId,
    p_storage_path: storagePath,
    p_media_mime_type: file.type || "image/jpeg",
  });

  if (insertError) {
    console.error("messages media insert failed", {
      conversationId,
      userId: auth.user.id,
      error: insertError,
    });
    return NextResponse.json({ error: `Fotograf mesaji gonderilemedi. (${insertError.code ?? "unknown"})` }, { status: 400 });
  }

  const { data: signed } = await supabase.storage.from("message-media").createSignedUrl(storagePath, 60 * 60);

  return NextResponse.json({
    message: {
      id: clientMessageId,
      ...(Array.isArray(insertedRows) ? insertedRows[0] : insertedRows),
      media_url: signed?.signedUrl ?? null,
      sender: {
        id: auth.user.id,
        username: auth.user.user_metadata?.username ?? "kullanici",
        display_name: auth.user.user_metadata?.display_name ?? "Kullanici",
        avatar_url: auth.user.user_metadata?.avatar_url ?? null,
      },
    },
  });
}
