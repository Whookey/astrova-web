"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startNavigationFeedback } from "@/lib/navigation-feedback";

type ReportActionProps = {
  targetType: "post" | "comment" | "profile";
  targetId: string;
  isAuthenticated: boolean;
  compact?: boolean;
  triggerLabel?: string;
  triggerClassName?: string;
};

const reasonOptions = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Taciz" },
  { value: "impersonation", label: "Taklit hesap" },
  { value: "abuse", label: "Uygunsuz içerik" },
  { value: "other", label: "Diğer" },
];

export function ReportAction({
  targetType,
  targetId,
  isAuthenticated,
  compact = false,
  triggerLabel = "Şikayet Et",
  triggerClassName,
}: Readonly<ReportActionProps>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAuthenticated) {
      startNavigationFeedback("Giriş açılıyor...");
      router.push("/giris");
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          details,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Şikayet gönderilemedi.");
      }

      setMessage("Şikayetin alındı.");
      setDetails("");
      setOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Şikayet gönderilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <button
        className={triggerClassName ?? (compact ? "button--muted" : "button--muted")}
        type="button"
        onClick={() => {
          if (!isAuthenticated) {
            startNavigationFeedback("Giriş açılıyor...");
            router.push("/giris");
            return;
          }
          setOpen((value) => !value);
        }}
      >
        {triggerLabel}
      </button>
      {open ? (
        <form className="card report-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor={`${targetType}-${targetId}-reason`}>Sebep</label>
            <select
              id={`${targetType}-${targetId}-reason`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              {reasonOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${targetType}-${targetId}-details`}>Kısa not</label>
            <textarea
              id={`${targetType}-${targetId}-details`}
              maxLength={500}
              value={details}
              placeholder="İstersen kısa bir not ekleyebilirsin."
              onChange={(event) => setDetails(event.target.value)}
            />
          </div>
          <div className="button-row">
            <button className="button" type="submit" disabled={busy}>
              {busy ? "Gönderiliyor..." : "Gönder"}
            </button>
            <button className="button--muted" type="button" onClick={() => setOpen(false)}>
              Vazgeç
            </button>
          </div>
        </form>
      ) : null}
      {error ? <p className="message--error">{error}</p> : null}
      {message ? <p className="message--success">{message}</p> : null}
      {!isAuthenticated ? <p className="tiny-copy">Şikayet göndermek için giriş yap.</p> : null}
    </div>
  );
}
