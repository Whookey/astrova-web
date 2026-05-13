"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { SharedDailyAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { zodiacSigns } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";

type AnalysisApiResponse = {
  success?: boolean;
  data?: { analysis?: SharedDailyAnalysis; source?: string } | null;
  error?: { code?: string; message?: string } | string;
};

const TOPICS: Array<{
  key: keyof Pick<SharedDailyAnalysis, "general" | "love" | "career" | "money" | "social" | "advice">;
  icon: string;
  label: string;
  colorClass: string;
}> = [
  { key: "general", icon: "✦", label: "Genel Enerji", colorClass: "analysis-card--cosmic" },
  { key: "love", icon: "♥", label: "Aşk", colorClass: "analysis-card--love" },
  { key: "career", icon: "◈", label: "Kariyer", colorClass: "analysis-card--career" },
  { key: "money", icon: "◊", label: "Para", colorClass: "analysis-card--money" },
  { key: "social", icon: "◉", label: "Sosyal", colorClass: "analysis-card--social" },
  { key: "advice", icon: "✧", label: "Günün Önerisi", colorClass: "analysis-card--advice" },
];

function AnalysisSkeleton() {
  return (
    <div className="analysis-reader">
      <div className="analysis-summary-card loading-card">
        <div className="loading-block loading-block--body" style={{ width: "90%" }} />
        <div className="loading-block loading-block--body" style={{ width: "70%" }} />
      </div>
      <div className="analysis-topic-grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="analysis-topic-card loading-card">
            <div className="loading-block" style={{ height: "20px", width: "40%", marginBottom: "12px" }} />
            <div className="loading-block loading-block--body" />
            <div className="loading-block loading-block--body" style={{ width: "80%" }} />
            <div className="loading-block loading-block--body" style={{ width: "60%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function AnalysisError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon">✦</div>
      <h2 className="empty-state__title">Analiz hazırlanamadı</h2>
      <p className="empty-state__text">{message}</p>
      <button className="button" type="button" onClick={onRetry}>
        Tekrar dene
      </button>
    </div>
  );
}

function ZodiacSwitcher({ currentSign, userSign }: { currentSign: ZodiacSign; userSign: ZodiacSign }) {
  return (
    <div className="analysis-sign-switcher" role="navigation" aria-label="Burç seçici">
      {zodiacSigns.map((sign) => (
        <Link
          key={sign}
          href={`/analiz?sign=${sign}`}
          className="analysis-sign-pill"
          data-active={sign === currentSign}
          aria-current={sign === currentSign ? "page" : undefined}
        >
          {formatZodiacSign(sign)}
          {sign === userSign ? <span className="analysis-sign-pill__dot" aria-label="Profil burcun" /> : null}
        </Link>
      ))}
    </div>
  );
}

export function DailyAnalysisReader({
  sign,
  userSign,
  initialAnalysis,
}: {
  sign: ZodiacSign;
  userSign: ZodiacSign;
  initialAnalysis: SharedDailyAnalysis | null;
}) {
  const [analysis, setAnalysis] = useState<SharedDailyAnalysis | null>(initialAnalysis);
  const [loading, setLoading] = useState(!initialAnalysis);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/daily-analysis/${sign}`, { cache: "no-store" });
      const payload = (await res.json()) as AnalysisApiResponse;

      if (res.ok && payload.data?.analysis) {
        setAnalysis(payload.data.analysis);
      } else {
        const msg =
          typeof payload.error === "string"
            ? payload.error
            : (payload.error?.message ?? "Analiz şu an hazır değil. Biraz sonra tekrar dene.");
        setError(msg);
      }
    } catch {
      setError("Analiz yüklenemedi. İnternet bağlantını kontrol et.");
    } finally {
      setLoading(false);
    }
  }, [sign]);

  // Fetch on mount if no server-provided analysis
  useEffect(() => {
    if (analysis) return;
    const timerId = window.setTimeout(() => {
      void fetchAnalysis();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [analysis, fetchAnalysis]);

  function handleRetry() {
    setAnalysis(null);
    setError(null);
  }

  return (
    <div className="page-stack">
      <ZodiacSwitcher currentSign={sign} userSign={userSign} />

      {loading ? (
        <>
          <div className="analysis-generating-notice">
            <span className="analysis-generating-dot" />
            Bugünün analizi hazırlanıyor...
          </div>
          <AnalysisSkeleton />
        </>
      ) : error ? (
        <AnalysisError message={error} onRetry={handleRetry} />
      ) : analysis ? (
        <AnalysisContent analysis={analysis} />
      ) : null}

      {/* Related links */}
      <div className="analysis-related">
        <span className="eyebrow">İlgili sayfalar</span>
        <div className="analysis-related__links">
          <Link href={`/horoscope/daily/${sign}`} className="button--ghost">
            Günlük Yorum
          </Link>
          <Link href="/gunluk-burcum" className="button--ghost">
            Burç Özetim
          </Link>
          <Link href="/burclar" className="button--ghost">
            Tüm Burçlar
          </Link>
        </div>
      </div>
    </div>
  );
}

function AnalysisContent({ analysis }: { analysis: SharedDailyAnalysis }) {
  const today = new Date().toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="analysis-reader">
      {/* Summary hero */}
      {analysis.summary ? (
        <div className="analysis-summary-card">
          <p className="analysis-summary-card__text">{analysis.summary}</p>
          <span className="analysis-summary-card__date">{today}</span>
        </div>
      ) : null}

      {/* Topic cards grid */}
      <div className="analysis-topic-grid">
        {TOPICS.map(({ key, icon, label, colorClass }) => {
          const text = analysis[key];
          if (!text) return null;
          return (
            <div key={key} className={`analysis-topic-card ${colorClass}`}>
              <div className="analysis-topic-card__header">
                <span className="analysis-topic-card__icon">{icon}</span>
                <span className="analysis-topic-card__label">{label}</span>
              </div>
              <p className="analysis-topic-card__body">{text}</p>
            </div>
          );
        })}
      </div>

      {/* Optional extras */}
      {analysis.lucky_time ?? analysis.compatible_energy ?? analysis.watch_out ? (
        <div className="analysis-extras">
          {analysis.lucky_time ? (
            <div className="analysis-extra-item">
              <span className="analysis-extra-item__label">Şanslı saat</span>
              <strong className="analysis-extra-item__value">{analysis.lucky_time}</strong>
            </div>
          ) : null}
          {analysis.compatible_energy ? (
            <div className="analysis-extra-item">
              <span className="analysis-extra-item__label">Uyumlu enerji</span>
              <strong className="analysis-extra-item__value">{analysis.compatible_energy}</strong>
            </div>
          ) : null}
          {analysis.watch_out ? (
            <div className="analysis-extra-item">
              <span className="analysis-extra-item__label">Dikkat et</span>
              <strong className="analysis-extra-item__value">{analysis.watch_out}</strong>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
