"use client";

import { useState } from "react";
import type { DailyHoroscopeAnalysis, DailyHoroscopeSummary, ZodiacSign } from "@/lib/domain/astrova";

type Props = {
  zodiacSign: ZodiacSign;
  summary: DailyHoroscopeSummary | null;
  initialAnalysis: DailyHoroscopeAnalysis | null;
};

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
        error?: string;
        analysis?: DailyHoroscopeAnalysis;
      };

      if (!response.ok || !payload.analysis) {
        throw new Error(
          payload.error ?? "Analiz şu anda hazırlanamadı. Lütfen biraz sonra tekrar dene.",
        );
      }

      setAnalysis(payload.analysis);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Analiz şu anda hazırlanamadı. Lütfen biraz sonra tekrar dene.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="card page-stack">
        <div className="section-row">
          <div className="page-stack">
            <strong className="author-name">Sana özel astrolojik yorum</strong>
            <span className="muted">
              {summary?.headline || "Bugünün enerjisini daha derin okumak için analizini hazırla."}
            </span>
          </div>
          <button className="button" type="button" onClick={handleGenerate} disabled={busy}>
            {busy ? "Hazırlanıyor..." : analysis ? "Analizi Yeniden Gör" : "Analizini hazırla"}
          </button>
        </div>
        {error ? <p className="message--error">{error}</p> : null}
      </div>

      {analysis ? (
        <div className="settings-grid">
          <div className="settings-item">
            <strong>Bugünün genel enerjisi</strong>
            <span className="muted">{analysis.general}</span>
          </div>
          <div className="settings-item">
            <strong>Duygusal alan</strong>
            <span className="muted">{analysis.love}</span>
          </div>
          <div className="settings-item">
            <strong>İletişim</strong>
            <span className="muted">{analysis.social}</span>
          </div>
          <div className="settings-item">
            <strong>İş ve hedefler</strong>
            <span className="muted">{analysis.career}</span>
          </div>
          <div className="settings-item">
            <strong>Dikkat etmen gereken nokta</strong>
            <span className="muted">{analysis.money}</span>
          </div>
          <div className="settings-item">
            <strong>Bugünün küçük önerisi</strong>
            <span className="muted">{analysis.advice}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
