import { resendApiKey, resendFromEmail, supportEmail } from "@/lib/config/env";

// Thin Resend wrapper. Transactional email is optional infrastructure here:
// when RESEND_API_KEY is absent every call reports "not configured" and the
// caller degrades gracefully rather than failing the request.

export type SendEmailResult =
  | { ok: true }
  | { ok: false; reason: "not_configured" | "send_failed" };

export type EmailAttachment = {
  filename: string;
  /** Raw bytes; base64-encoded here rather than at every call site. */
  content: Buffer;
};

// Gönderen adres bir "noreply" kutusu ve astro-va.com'un MX kaydı yok: oraya
// yazılan her yanıt gönderene geri döner. Ürünü teslim eden postanın yanıtı
// bir yere düşmüyorsa, müşterinin en doğal hamlesi -- "cevapla" -- sessizce
// kaybolur. Reply-To, o yanıtı gerçekten okunan kutuya yönlendirir.
//
// Adres doğrudan SELLER_EMAIL'den okunuyordu; sayfaların kullandığı yedek
// buraya uğramıyordu. supportEmail yedeği de taşıyor, böylece yanıt yolu
// değişkenin dolu olmasına bağlı kalmıyor.
const replyToAddress = supportEmail;

export async function sendEmail(args: {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachment[];
}): Promise<SendEmailResult> {
  if (!resendApiKey) return { ok: false, reason: "not_configured" };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [args.to],
        ...(replyToAddress ? { reply_to: replyToAddress } : {}),
        subject: args.subject,
        html: args.html,
        text: args.text,
        ...(args.attachments?.length
          ? {
              attachments: args.attachments.map((file) => ({
                filename: file.filename,
                content: file.content.toString("base64"),
              })),
            }
          : {}),
      }),
      // Attachments push a few hundred kilobytes over the wire, so the ten
      // seconds that suits a plain message is not enough here.
      signal: AbortSignal.timeout(args.attachments?.length ? 30_000 : 10_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("resend send failed", {
        scope: "lib_email_resend",
        status: response.status,
        // Never log the recipient address or the message body.
        detail: detail.slice(0, 200),
      });
      return { ok: false, reason: "send_failed" };
    }

    return { ok: true };
  } catch (error) {
    console.error("resend send threw", {
      scope: "lib_email_resend",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return { ok: false, reason: "send_failed" };
  }
}

// Outermost wrapper for every transactional mail.
//
// Table-based with inline styles because that is the only layout Outlook and
// Gmail both render predictably; `max-width` on the table keeps it readable on
// a phone without a media query, which several clients strip anyway. Callers
// pass already-escaped HTML.
export function renderEmailDocument(args: {
  heading: string;
  contentHtml: string;
  footnote: string;
  previewText?: string;
}) {
  return `<!doctype html>
<html lang="tr">
  <body style="margin:0;padding:24px;background:#070816;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f5f2ff;">
    ${
      args.previewText
        ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${args.previewText}</div>`
        : ""
    }
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#11142a;border-radius:20px;">
      <tr>
        <td style="padding:32px;">
          <p style="margin:0 0 6px;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#aea8c8;">Astrova</p>
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#f5f2ff;">${args.heading}</h1>
          ${args.contentHtml}
          <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#8b86a6;">
            ${args.footnote}
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

// A single paragraph plus one call to action — the shape every account mail
// (verification, reset, welcome) happens to have.
function renderEmailShell(args: {
  heading: string;
  bodyHtml: string;
  actionLink: string;
  actionLabel: string;
  footnote: string;
}) {
  return renderEmailDocument({
    heading: args.heading,
    footnote: args.footnote,
    contentHtml: `
          <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#cfc9e6;">
            ${args.bodyHtml}
          </p>
          <p style="margin:0 0 24px;">
            <a href="${args.actionLink}"
               style="display:inline-block;padding:13px 24px;border-radius:999px;background:#8465ff;color:#ffffff;font-weight:600;font-size:15px;text-decoration:none;">
              ${args.actionLabel}
            </a>
          </p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#8b86a6;">
            Buton çalışmazsa bu bağlantıyı tarayıcına yapıştırabilirsin:<br />
            <span style="word-break:break-all;color:#ab92ff;">${args.actionLink}</span>
          </p>`,
  });
}

function safeDisplayName(value: string) {
  return value.replace(/[<>]/g, "").slice(0, 60) || "Merhaba";
}

// Anything interpolated into an email that did not come from our own content
// tables — a city name, a reference code, an address — goes through this first.
export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Password reset. The link points at /auth/confirm, which exchanges the token
// for a cookie session and then drops the user on the "set a new password"
// form. The link is single-use and expires on Supabase's side.
export function renderPasswordResetEmail(args: {
  displayName: string;
  actionLink: string;
}) {
  const safeName = safeDisplayName(args.displayName);

  const text = [
    `${safeName}, Astrova şifreni sıfırlama isteği aldık.`,
    "",
    "Yeni şifre belirlemek için aşağıdaki bağlantıya tıkla:",
    args.actionLink,
    "",
    "Bu bağlantı tek kullanımlıktır ve kısa süre sonra geçersiz olur.",
    "",
    "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.",
    "Astrova",
  ].join("\n");

  const html = renderEmailShell({
    heading: "Şifreni sıfırla",
    bodyHtml: `${safeName}, hesabın için şifre sıfırlama isteği aldık.
      Aşağıdaki butona tıklayarak yeni bir şifre belirleyebilirsin.
      Bağlantı <strong>tek kullanımlıktır</strong> ve kısa süre sonra geçersiz olur.`,
    actionLink: args.actionLink,
    actionLabel: "Yeni şifre belirle",
    footnote:
      "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin — şifren değişmeden kalır.",
  });

  return { html, text };
}

export function renderWelcomeEmail() {
  const text = [
    "Astrova listesine katıldın.",
    "",
    "Bundan sonra günlük burç yorumunu ve yeni astroloji araçlarını e-postana göndereceğiz.",
    "",
    "Ayrılmak istersen bu e-postayı yanıtlaman yeterli.",
    "Astrova",
  ].join("\n");

  const html = renderEmailShell({
    heading: "Listeye katıldın",
    bodyHtml:
      "Bundan sonra günlük burç yorumunu ve yeni astroloji araçlarını e-postana göndereceğiz. " +
      "Spam göndermiyoruz; ayrılmak istersen bu e-postayı yanıtlaman yeterli.",
    actionLink: "https://astro-va.com/dogum-haritasi",
    actionLabel: "Doğum haritanı hesapla",
    footnote: "Bu listeye sen kaydolmadıysan bu e-postayı yok sayabilirsin.",
  });

  return { html, text };
}

export function renderVerificationEmail(args: {
  displayName: string;
  actionLink: string;
}) {
  const safeName = safeDisplayName(args.displayName);

  const text = [
    `${safeName}, Astrova hesabını doğrula.`,
    "",
    "Aşağıdaki bağlantıya tıklayarak e-posta adresini doğrulayabilirsin:",
    args.actionLink,
    "",
    "Doğrulama zorunlu değil — Astrova'yı doğrulamadan da kullanmaya devam edebilirsin.",
    "Doğrulanmış bir e-posta, şifreni unuttuğunda hesabını kurtarmanı sağlar.",
    "",
    "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.",
    "Astrova",
  ].join("\n");

  const html = renderEmailShell({
    heading: "E-posta adresini doğrula",
    bodyHtml: `${safeName}, aşağıdaki butona tıklayarak e-posta adresini doğrulayabilirsin.
      Doğrulama <strong>zorunlu değil</strong>; Astrova'yı doğrulamadan da kullanmaya devam edebilirsin.
      Doğrulanmış bir e-posta, şifreni unuttuğunda hesabını kurtarmanı sağlar.`,
    actionLink: args.actionLink,
    actionLabel: "E-postamı doğrula",
    footnote: "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.",
  });

  return { html, text };
}
