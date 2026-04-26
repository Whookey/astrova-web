import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { validateReportInput } from "@/lib/safety/validation";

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
      { error: "Supabase istemci ayarları eksik." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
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
      return NextResponse.json(
        { error: "Kendi profilini şikayet edemezsin." },
        { status: 400 },
      );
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
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Şikayet gönderilemedi.",
      },
      { status: 400 },
    );
  }
}
