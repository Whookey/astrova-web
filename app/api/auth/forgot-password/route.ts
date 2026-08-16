import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { emailVerificationEnabled, publicSiteUrl } from "@/lib/config/env";
import { renderPasswordResetEmail, sendEmail } from "@/lib/email/resend";
import { enforceRateLimit } from "@/lib/security/rate-limit";

// Starts the password-reset flow.
//
// Two rules drive the whole handler:
//
//  1. It never reveals whether an account exists. Unknown address, known
//     address, send failure — the caller always gets the same success payload.
//     Anything else turns this endpoint into a free account-enumeration oracle,
//     which is exactly what /api/auth/login was hardened against.
//  2. Mail is sent through Resend with a link we build ourselves from the
//     token hash, not Supabase's action_link, so /auth/confirm can put the
//     session into cookies. See app/auth/confirm/route.ts.

const genericResult = { sent: true } as const;

async function resolveEmail(identifier: string): Promise<string | null> {
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  if (identifier.includes("@")) return identifier;

  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("username", identifier)
    .limit(1)
    .maybeSingle();

  if (!profile?.id) return null;

  const { data } = await admin.auth.admin.getUserById(String(profile.id));
  return data?.user?.email ?? null;
}

export async function POST(request: Request) {
  if (!emailVerificationEnabled) {
    // An operator misconfiguration, not something a caller can probe for.
    return apiFailure(
      "EMAIL_NOT_CONFIGURED",
      "Şifre sıfırlama şu anda kullanılamıyor. Lütfen daha sonra tekrar dene.",
      503,
    );
  }

  // Anonymous endpoint that sends mail to an address the caller chooses, so the
  // quota has to be tight: 5 attempts per IP per 15 minutes.
  const limit = await enforceRateLimit({
    request,
    action: "password_reset_request",
    max: 5,
    windowSeconds: 15 * 60,
  });
  if (!limit.ok) {
    return apiFailure(
      "RATE_LIMITED",
      "Çok fazla deneme yaptın. Birazdan tekrar dene.",
      429,
    );
  }

  let identifier = "";
  try {
    const body = (await request.json()) as { identifier?: string };
    identifier = String(body.identifier ?? "").trim().toLowerCase();
  } catch {
    identifier = "";
  }

  if (identifier.length < 3 || identifier.length > 254) {
    // Still generic — a malformed identifier tells the caller nothing either.
    return apiSuccess(genericResult);
  }

  const email = await resolveEmail(identifier);
  if (!email) return apiSuccess(genericResult);

  const admin = createAdminSupabaseClient();
  if (!admin) return apiSuccess(genericResult);

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
    type: "recovery",
    email,
  });

  const tokenHash = linkData?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error("password reset link generation failed", {
      scope: "api_auth_forgot_password",
      error: linkError?.message ?? "no_hashed_token",
    });
    return apiSuccess(genericResult);
  }

  const site = publicSiteUrl.replace(/\/$/, "");
  const actionLink =
    `${site}/auth/confirm` +
    `?token_hash=${encodeURIComponent(tokenHash)}` +
    `&type=recovery` +
    `&next=${encodeURIComponent("/sifre-yenile")}`;

  const { data: profile } = await admin
    .from("profiles")
    .select("display_name")
    .eq("id", String(linkData.user?.id ?? ""))
    .limit(1)
    .maybeSingle();

  const { html, text } = renderPasswordResetEmail({
    displayName: String(profile?.display_name ?? "Merhaba"),
    actionLink,
  });

  const sent = await sendEmail({
    to: email,
    subject: "Astrova — şifreni sıfırla",
    html,
    text,
  });

  if (!sent.ok) {
    console.error("password reset mail failed", {
      scope: "api_auth_forgot_password",
      reason: sent.reason,
    });
  }

  // Same response either way.
  return apiSuccess(genericResult);
}
