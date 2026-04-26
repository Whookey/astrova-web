"use client";

import { useState } from "react";
import type {
  DailyHoroscopeAnalysis,
  DailyHoroscopeSummary,
  ZodiacSign,
} from "@/lib/domain/astrova";

type Props = {
  zodiacSign: ZodiacSign;
  summary: DailyHoroscopeSummary | null;
  initialAnalysis: DailyHoroscopeAnalysis | null;
};

function toFriendlyAnalysisError(message: string) {
  const value = message.toLowerCase();

  if (value.includes("giriş") || value.includes("unauthorized")) {
    return "Devam etmek için giriş yapmalısın.";
  }

  if (value.includes("burç") || value.includes("zodiac")) {
    return "Burç bilgini kontrol edip tekrar dene.";
  }

  if (value.includes("servis") || value.includes("unavailable") || value.includes("function")) {
    return "Analiz şu an kullanılamıyor. Birazdan tekrar deneyebilirsin.";
  }

  return "Analiz oluşturulamadı. Birazdan tekrar deneyebilirsin.";
}

export function AnalysisRequestCard({ zodiacSign, summary, initialAnalysis }: Readonly<Props>) {
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/analysis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ zodiacSign }),
      });

      const payload = (await response.json()) as {
        success?: boolean;
        data?: { analysis?: DailyHoroscopeAnalysis } | null;
        error?: { message?: string } | string;
        analysis?: DailyHoroscopeAnalysis;
      };
      const analysisFromApi = payload.data?.analysis ?? payload.analysis;
      const messageFromApi = typeof payload.error === "string" ? payload.error : payload.error?.message;

      if (!response.ok || !analysisFromApi) {
        throw new Error(messageFromApi ?? "Analiz oluşturulamadı. Birazdan tekrar deneyebilirsin.");
      }

      setAnalysis(analysisFromApi);
    } catch (requestError) {
      const rawMessage = requestError instanceof Error ? requestError.message : "";
      setError(toFriendlyAnalysisError(rawMessage));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="card page-stack">
        <div className="section-row">
          <div className="page-stack">
            <strong className="author-name">Detaylı yorum</strong>
            <span className="muted">{summary?.headline || "Bugünün enerjisine daha yakından bak."}</span>
          </div>
          <button className="button" type="button" onClick={handleGenerate} disabled={busy}>
            {busy ? "Hazırlanıyor..." : analysis ? "Yenile" : "Analizi Başlat"}
          </button>
        </div>
        {error ? (
          <div className="page-stack">
            <p className="message--error">{error}</p>
            <div className="inline-actions">
              <button className="button--muted" type="button" onClick={handleGenerate} disabled={busy}>
                Tekrar Dene
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {analysis ? (
        <div className="settings-grid">
          <div className="settings-item">
            <strong>Genel enerji</strong>
            <span className="muted">{analysis.general}</span>
          </div>
          <div className="settings-item">
            <strong>Aşk</strong>
            <span className="muted">{analysis.love}</span>
          </div>
          <div className="settings-item">
            <strong>Sosyal alan</strong>
            <span className="muted">{analysis.social}</span>
          </div>
          <div className="settings-item">
            <strong>İş ve hedefler</strong>
            <span className="muted">{analysis.career}</span>
          </div>
          <div className="settings-item">
            <strong>Para</strong>
            <span className="muted">{analysis.money}</span>
          </div>
          <div className="settings-item">
            <strong>Bugün için not</strong>
            <span className="muted">{analysis.advice}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
