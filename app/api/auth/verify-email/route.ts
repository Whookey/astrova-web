import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/admin/client";
import { emailVerificationEnabled, publicSiteUrl } from "@/lib/config/env";
import { renderVerificationEmail, sendEmail } from "@/lib/email/resend";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Sends an optional email-verification link to the signed-in user.
//
// Verification is deliberately NOT required to use Astrova: Supabase's own
// "Confirm email" setting stays off, sign-up returns a session immediately, and
// this endpoint only offers the user a way to confirm their address so account
// recovery works later. Nothing in the product gates on email_confirmed_at.
//
// The link itself is a Supabase magic link generated with the service role;
// clicking it both confirms the address and signs the user in.
export async function POST(request: Request) {
  if (!emailVerificationEnabled) {
    return apiFailure(
      "EMAIL_NOT_CONFIGURED",
      "E-posta gönderimi şu anda yapılandırılmamış.",
      503,
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiFailure("UNAUTHORIZED", "Devam etmek için giriş yap.", 401);
  }

  if (user.email_confirmed_at) {
    return apiSuccess({ alreadyVerified: true });
  }

  const email = user.email ?? "";
  if (!email) {
    return apiFailure("NO_EMAIL", "Hesabına bağlı bir e-posta adresi bulunamadı.", 400);
  }

  // Sending mail costs money and can be used to spam a third party's inbox,
  // so cap it hard: 3 verification mails per user per hour.
  const limit = await enforceRateLimit({
    request,
    action: "verify_email_send",
    max: 3,
    windowSeconds: 60 * 60,
    supabase,
    userId: user.id,
  });
  if (!limit.ok) {
    return apiFailure(
      "RATE_LIMITED",
      "Çok fazla doğrulama e-postası istedin. Birazdan tekrar dene.",
      429,
    );
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiFailure("SERVICE_UNAVAILABLE", "Servis şu anda kullanılamıyor.", 503);
  }

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });

  // Build the link from the token hash instead of using Supabase's ready-made
  // action_link. That link returns the session in a URL fragment, which never
  // reaches the server, so an SSR cookie session would not be established and
  // the user would land logged out. /auth/confirm redeems the hash server-side.
  const tokenHash = linkData?.properties?.hashed_token;

  if (linkError || !tokenHash) {
    console.error("verification link generation failed", {
      scope: "api_auth_verify_email",
      error: linkError?.message ?? "no_hashed_token",
    });
    return apiFailure(
      "LINK_FAILED",
      "Doğrulama bağlantısı oluşturulamadı. Birazdan tekrar dene.",
      503,
    );
  }

  const site = publicSiteUrl.replace(/\/$/, "");
  const actionLink =
    `${site}/auth/confirm` +
    `?token_hash=${encodeURIComponent(tokenHash)}` +
    `&type=magiclink` +
    `&next=${encodeURIComponent("/profil/ayarlar?dogrulandi=1")}`;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .limit(1)
    .maybeSingle();

  const { html, text } = renderVerificationEmail({
    displayName: String(profile?.display_name ?? "Merhaba"),
    actionLink,
  });

  const sent = await sendEmail({
    to: email,
    subject: "Astrova — e-posta adresini doğrula",
    html,
    text,
  });

  if (!sent.ok) {
    return apiFailure(
      "SEND_FAILED",
      "Doğrulama e-postası gönderilemedi. Birazdan tekrar dene.",
      503,
    );
  }

  return apiSuccess({ sent: true });
}
