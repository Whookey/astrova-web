import { NextResponse } from "next/server";
import { getFunctionUrl } from "@/lib/config/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Analiz şu anda hazırlanamadı. Lütfen biraz sonra tekrar dene." },
      { status: 503 },
    );
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !session?.access_token) {
    return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { zodiacSign?: string } | null;
  const zodiacSign = body?.zodiacSign?.trim().toLowerCase();

  if (!zodiacSign) {
    return NextResponse.json(
      { error: "Analiz şu anda hazırlanamadı. Lütfen biraz sonra tekrar dene." },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(getFunctionUrl("generate-horoscope"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        zodiac_sign: zodiacSign,
        date: new Date().toISOString().slice(0, 10),
        mode: "detailed",
      }),
    });

    const payload = (await response.json().catch(() => null)) as
      | {
          error?: string;
          user_id?: string;
          date_key?: string;
          zodiac_sign?: string;
          general?: string;
          love?: string;
          money?: string;
          career?: string;
          social?: string;
          advice?: string;
          generated_at?: string;
        }
      | null;

    if (
      !response.ok ||
      !payload?.general ||
      !payload.love ||
      !payload.money ||
      !payload.career ||
      !payload.social ||
      !payload.advice
    ) {
      throw new Error(payload?.error);
    }

    return NextResponse.json({
      analysis: {
        user_id: String(payload.user_id ?? user.id),
        date_key: String(payload.date_key ?? new Date().toISOString().slice(0, 10)),
        zodiac_sign: payload.zodiac_sign ?? zodiacSign,
        general: payload.general,
        love: payload.love,
        money: payload.money,
        career: payload.career,
        social: payload.social,
        advice: payload.advice,
        generated_at: String(payload.generated_at ?? new Date().toISOString()),
      },
    });
  } catch (error) {
    console.error("analysis route error", error);
    return NextResponse.json(
      { error: "Analiz şu anda hazırlanamadı. Lütfen biraz sonra tekrar dene." },
      { status: 500 },
    );
  }
}
