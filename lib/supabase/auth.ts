import type { SupabaseClient } from "@supabase/supabase-js";
import { publicEnvAvailable } from "@/lib/config/env";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";

// Sign-in is delegated to /api/auth/login. The account email is never sent to
// the browser — the server resolves username → email, signs in, and writes the
// session cookies onto the response. The caller should do a full navigation
// afterwards so every client picks up the new session from those cookies.
export async function signInWithIdentifier(credentials: {
  identifier: string;
  password: string;
}) {
  if (!publicEnvAvailable) {
    throw new Error("Giriş şu anda kullanılamıyor.");
  }

  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      identifier: credentials.identifier.trim(),
      password: credentials.password,
    }),
  });

  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    error?: { code?: string; message?: string } | null;
  } | null;

  if (!response.ok || !payload?.success) {
    throw new Error(
      payload?.error?.message ?? "Giriş yapılamadı. Bilgilerini kontrol edip tekrar dene.",
    );
  }
}

export async function ensureUsernameAvailable(
  supabase: SupabaseClient,
  username: string,
) {
  const cleanUsername = username.trim().toLowerCase();
  if (cleanUsername.length < 3) {
    return false;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", cleanUsername)
    .limit(1);

  if (error) {
    throw error;
  }

  return (data ?? []).length === 0;
}

export function getZodiacSignFromBirthDate(value: string): ZodiacSign {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Dogum tarihini kontrol et.");
  }

  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  const orderedRanges = [
    { sign: "aquarius", start: [1, 20], end: [2, 18] },
    { sign: "pisces", start: [2, 19], end: [3, 20] },
    { sign: "aries", start: [3, 21], end: [4, 19] },
    { sign: "taurus", start: [4, 20], end: [5, 20] },
    { sign: "gemini", start: [5, 21], end: [6, 20] },
    { sign: "cancer", start: [6, 21], end: [7, 22] },
    { sign: "leo", start: [7, 23], end: [8, 22] },
    { sign: "virgo", start: [8, 23], end: [9, 22] },
    { sign: "libra", start: [9, 23], end: [10, 22] },
    { sign: "scorpio", start: [10, 23], end: [11, 21] },
    { sign: "sagittarius", start: [11, 22], end: [12, 21] },
    { sign: "capricorn", start: [12, 22], end: [1, 19] },
  ] as const;

  for (const range of orderedRanges) {
    const [startMonth, startDay] = range.start;
    const [endMonth, endDay] = range.end;
    const wrapsYear = startMonth > endMonth;

    if (!wrapsYear) {
      const isMatch =
        (month === startMonth && day >= startDay) ||
        (month === endMonth && day <= endDay) ||
        (month > startMonth && month < endMonth);
      if (isMatch) {
        return range.sign;
      }
    } else {
      const isMatch =
        (month === startMonth && day >= startDay) ||
        (month === endMonth && day <= endDay) ||
        month > startMonth ||
        month < endMonth;
      if (isMatch) {
        return range.sign;
      }
    }
  }

  return zodiacSigns[4];
}