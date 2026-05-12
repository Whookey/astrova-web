"use client";

import { useEffect, useRef, useState } from "react";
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shouldUseDropdown = compact || triggerClassName === "kebab-button";

  useEffect(() => {
    if (!menuOpen && !modalOpen) {
      return undefined;
    }

    function handlePointerDown(event: MouseEvent) {
      if (menuOpen && !rootRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setModalOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen, modalOpen]);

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
      setModalOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Şikayet gönderilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack report-action" ref={rootRef}>
      <button
        className={triggerClassName ?? (compact ? "button--muted" : "button--muted")}
        type="button"
        aria-haspopup={shouldUseDropdown ? "menu" : "dialog"}
        aria-expanded={shouldUseDropdown ? menuOpen : modalOpen}
        onClick={() => {
          if (!isAuthenticated) {
            startNavigationFeedback("Giriş açılıyor...");
            router.push("/giris");
            return;
          }

          if (shouldUseDropdown) {
            setMenuOpen((value) => !value);
            return;
          }

          setModalOpen(true);
        }}
      >
        {triggerLabel}
      </button>

      {shouldUseDropdown && menuOpen ? (
        <div className="header-dropdown report-action__dropdown" role="menu" aria-label="Gönderi işlemleri">
          <button
            className="header-dropdown__item header-dropdown__item--button"
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setModalOpen(true);
            }}
          >
            Şikayet et
          </button>
        </div>
      ) : null}

      {modalOpen ? (
        <div className="report-modal__backdrop" role="presentation" onClick={() => setModalOpen(false)}>
          <div
            className="card report-modal__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Şikayet gönder"
            onClick={(event) => event.stopPropagation()}
          >
            <form className="report-form" onSubmit={handleSubmit}>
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
                <button className="button--muted" type="button" onClick={() => setModalOpen(false)}>
                  Vazgeç
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {error ? <p className="message--error">{error}</p> : null}
      {message ? <p className="message--success">{message}</p> : null}
      {!isAuthenticated ? <p className="tiny-copy">Şikayet göndermek için giriş yap.</p> : null}
    </div>
  );
}
