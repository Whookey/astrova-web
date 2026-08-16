"use client";

import { useState, useSyncExternalStore } from "react";

const DISMISS_KEY = "astrova_email_notice_dismissed";

// localStorage is an external store, so it is read through
// useSyncExternalStore rather than copied into state from an effect. The
// server snapshot reports "dismissed" so the bar never renders during SSR and
// cannot cause a hydration mismatch.
const dismissListeners = new Set<() => void>();

function subscribeToDismiss(callback: () => void) {
  dismissListeners.add(callback);
  return () => {
    dismissListeners.delete(callback);
  };
}

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function markDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Private mode / storage disabled — the listeners below still hide it.
  }
  dismissListeners.forEach((listener) => listener());
}

// Optional-verification nudge. Nothing in the product is gated on a verified
// address; this bar only explains why verifying is useful and lets the user
// trigger the mail. It can be dismissed permanently.
export function EmailVerificationNotice({ email }: Readonly<{ email: string }>) {
  const dismissed = useSyncExternalStore(subscribeToDismiss, readDismissed, () => true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  async function sendVerification() {
    setBusy(true);
    setStatus("idle");

    try {
      const response = await fetch("/api/auth/verify-email", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        error?: { message?: string } | null;
      } | null;

      if (response.ok && payload?.success) {
        setStatus("sent");
        setMessage("Doğrulama bağlantısı e-posta adresine gönderildi.");
      } else {
        setStatus("error");
        setMessage(payload?.error?.message ?? "Gönderilemedi. Birazdan tekrar dene.");
      }
    } catch {
      setStatus("error");
      setMessage("Bağlantı hatası. Birazdan tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  if (dismissed) return null;

  return (
    <div className="verify-bar" role="status">
      <div className="verify-bar__copy">
        <strong className="verify-bar__title">E-postanı doğrulamak ister misin?</strong>
        <span className="verify-bar__text">
          {status === "idle"
            ? `${email} adresini doğrularsan şifreni unuttuğunda hesabını kurtarabilirsin. Zorunlu değil — Astrova'yı kullanmaya devam edebilirsin.`
            : message}
        </span>
      </div>
      <div className="verify-bar__actions">
        {status !== "sent" ? (
          <button className="button--muted" type="button" onClick={sendVerification} disabled={busy}>
            {busy ? "Gönderiliyor..." : "Doğrulama gönder"}
          </button>
        ) : null}
        <button
          className="verify-bar__dismiss"
          type="button"
          onClick={markDismissed}
          aria-label="Bildirimi kapat"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
