import { NextResponse } from "next/server";
import { validateReportInput } from "@/lib/safety/validation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";

async function targetExists(
  targetType: string,
  targetId: string,
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
) {
  if (targetType === "post") {
    const { data } = await supabase
      .from("posts")
      .select("id")
      .eq("id", targetId)
      .limit(1)
      .maybeSingle();
    return Boolean(data?.id);
  }

  if (targetType === "comment") {
    const { data } = await supabase
      .from("post_comments")
      .select("id")
      .eq("id", targetId)
      .limit(1)
      .maybeSingle();
    return Boolean(data?.id);
  }

  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", targetId)
    .limit(1)
    .maybeSingle();
  return Boolean(data?.id);
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Uygulama bağlantısı şu anda kullanılamıyor." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Devam etmek için giriş yap." }, { status: 401 });
  }

  // Reports are abused as a harassment vector. 10 per user per hour is plenty
  // for legitimate moderation use.
  const limit = await enforceRateLimit({
    request,
    action: "report_submit",
    max: 10,
    windowSeconds: 60 * 60,
    supabase,
    userId: user.id,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Çok hızlı şikayet gönderdin. Birazdan tekrar dene." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, limit.retryAfterSeconds)) } },
    );
  }

  try {
    const rawBody = (await request.json()) as {
      targetType?: string;
      targetId?: string;
      reason?: string;
      details?: string;
    };
    const input = validateReportInput({
      targetType: rawBody.targetType ?? "",
      targetId: rawBody.targetId ?? "",
      reason: rawBody.reason ?? "",
      details: rawBody.details ?? "",
    });

    if (!(await targetExists(input.targetType, input.targetId, supabase))) {
      return NextResponse.json({ error: "Şikayet edilen içerik bulunamadı." }, { status: 404 });
    }

    if (input.targetType === "profile" && input.targetId === user.id) {
      return NextResponse.json({ error: "Kendi profilini şikayet edemezsin." }, { status: 400 });
    }

    const payload = {
      reporter_id: user.id,
      target_type: input.targetType,
      target_id: input.targetId,
      reason: input.reason,
      status: "open",
      created_at: new Date().toISOString(),
      details: input.details || null,
    };

    let insertError: Error | null = null;
    const { error } = await supabase.from("reports").insert(payload);
    if (error) {
      insertError = error;
    }

    if (insertError && /details/i.test(insertError.message)) {
      const retry = await supabase.from("reports").insert({
        reporter_id: user.id,
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
        status: "open",
        created_at: new Date().toISOString(),
      });
      if (retry.error) {
        throw retry.error;
      }
    } else if (insertError) {
      throw insertError;
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "unknown_error";
    // Surface only validation-style messages to the client. Anything else
    // (DB errors, RLS denials) gets a generic response to avoid schema leaks.
    const isValidationMessage =
      rawMessage.startsWith("Şikayet") || rawMessage.startsWith("Açıklama");
    console.error("report create failed", {
      scope: "api_reports_post",
      error: rawMessage,
    });
    return NextResponse.json(
      { error: isValidationMessage ? rawMessage : "Şikayet gönderilemedi." },
      { status: 400 },
    );
  }
}
