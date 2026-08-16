import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Password sign-in happens entirely on the server.
//
// The previous flow resolved a username to its auth email through
// /api/auth/resolve-username and handed that email back to the browser so the
// client could call signInWithPassword. That endpoint was an email-disclosure
// oracle: anyone could POST a username and read the account's real address.
// Here the email never leaves the server — we resolve it, sign in, and the
// @supabase/ssr client writes the session cookies onto the response.
//
// Every failure mode below returns the same INVALID_CREDENTIALS message so the
// response can't be used to tell "no such user" apart from "wrong password".

const usernamePattern = /^[a-z0-9_]+$/;
const genericFailure = "E-posta/kullanıcı adı veya şifre hatalı.";

async function resolveEmailForUsername(username: string): Promise<string | null> {
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .limit(1)
    .maybeSingle();

  if (!profile?.id) return null;

  const { data } = await admin.auth.admin.getUserById(String(profile.id));
  return data?.user?.email ?? null;
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return apiFailure("SERVICE_UNAVAILABLE", "Giriş şu anda kullanılamıyor.", 503);
  }

  // Credential stuffing guard. Anonymous callers are keyed by IP, so this is
  // per-instance on serverless — Supabase enforces its own auth limits behind
  // us; this just blunts the cheap high-volume case.
  const limit = await enforceRateLimit({
    request,
    action: "login_attempt",
    max: 12,
    windowSeconds: 5 * 60,
  });
  if (!limit.ok) {
    return apiFailure("RATE_LIMITED", "Çok sık denedin. Birazdan tekrar dene.", 429);
  }

  const body = (await request.json().catch(() => null)) as {
    identifier?: unknown;
    password?: unknown;
  } | null;

  const identifier = String(body?.identifier ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");

  if (identifier.length < 3 || password.length < 6) {
    return apiFailure("INVALID_CREDENTIALS", genericFailure, 400);
  }

  let email = identifier;

  if (!identifier.includes("@")) {
    if (!usernamePattern.test(identifier)) {
      return apiFailure("INVALID_CREDENTIALS", genericFailure, 401);
    }

    const resolved = await resolveEmailForUsername(identifier);
    if (!resolved) {
      return apiFailure("INVALID_CREDENTIALS", genericFailure, 401);
    }
    email = resolved;
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const raw = (error.message ?? "").toLowerCase();

    if (raw.includes("email not confirmed") || raw.includes("confirm")) {
      return apiFailure(
        "EMAIL_NOT_CONFIRMED",
        "Önce e-posta adresini doğrulamalısın.",
        401,
      );
    }

    if (raw.includes("too many") || raw.includes("rate")) {
      return apiFailure(
        "RATE_LIMITED",
        "Çok sık denedin. Birazdan tekrar deneyebilirsin.",
        429,
      );
    }

    return apiFailure("INVALID_CREDENTIALS", genericFailure, 401);
  }

  return apiSuccess({ ok: true });
}
