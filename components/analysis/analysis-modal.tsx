"use client";

import { useEffect, useRef } from "react";
import type { ZodiacDailyAnalysis, ZodiacSign } from "@/lib/domain/astrova";

// ---------------------------------------------------------------------------
// Static metadata
// ---------------------------------------------------------------------------

const SIGN_TR: Record<ZodiacSign, string> = {
  aries: "Koç", taurus: "Boğa", gemini: "İkizler", cancer: "Yengeç",
  leo: "Aslan", virgo: "Başak", libra: "Terazi", scorpio: "Akrep",
  sagittarius: "Yay", capricorn: "Oğlak", aquarius: "Kova", pisces: "Balık",
};

const SIGN_SYMBOL: Record<ZodiacSign, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋",
  leo: "♌", virgo: "♍", libra: "♎", scorpio: "♏",
  sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
};

const SIGN_DATES: Record<ZodiacSign, string> = {
  aries: "21 Mar – 19 Nis", taurus: "20 Nis – 20 May", gemini: "21 May – 20 Haz",
  cancer: "21 Haz – 22 Tem", leo: "23 Tem – 22 Ağu", virgo: "23 Ağu – 22 Eyl",
  libra: "23 Eyl – 22 Eki", scorpio: "23 Eki – 21 Kas", sagittarius: "22 Kas – 21 Ara",
  capricorn: "22 Ara – 19 Oca", aquarius: "20 Oca – 18 Şub", pisces: "19 Şub – 20 Mar",
};

const SECTIONS = [
  { key: "energy"  as const, label: "Günün Enerjisi", icon: "✦" },
  { key: "love"    as const, label: "Aşk",            icon: "♥" },
  { key: "career"  as const, label: "Kariyer",        icon: "◈" },
  { key: "social"  as const, label: "Sosyal Hayat",   icon: "◉" },
  { key: "mood"    as const, label: "Ruh Hali",       icon: "☽" },
  { key: "advice"  as const, label: "Günlük Tavsiye", icon: "✧" },
];

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SectionSkeleton({ icon, label, sectionKey }: { icon: string; label: string; sectionKey: string }) {
  return (
    <div className={`analysis-section analysis-section--${sectionKey} analysis-section--skeleton`}>
      <div className="analysis-section__header">
        <span className="analysis-section__icon" aria-hidden="true">{icon}</span>
        <span className="analysis-section__label">{label}</span>
      </div>
      <div className="loading-block" style={{ height: "14px", width: "92%", marginBottom: "7px" }} />
      <div className="loading-block" style={{ height: "14px", width: "80%", marginBottom: "7px" }} />
      <div className="loading-block" style={{ height: "14px", width: "66%" }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  sign: ZodiacSign;
  isUserSign: boolean;
  analysis: ZodiacDailyAnalysis | null;  // null while loading
  isLoading: boolean;
  error: string | null;
  signIndex: number;   // position in ordered array (0-based)
  totalSigns: number;  // always 12
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRetry: () => void;
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function AnalysisModal({
  sign, isUserSign, analysis, isLoading, error,
  signIndex, totalSigns, onClose, onPrev, onNext, onRetry,
}: Readonly<Props>) {
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const dateLabel = new Date().toLocaleDateString("tr-TR", {
    weekday: "long", day: "numeric", month: "long",
  });

  // Keyboard: Escape = close, ← → = navigate
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape")     { onClose(); return; }
      if (e.key === "ArrowLeft")  { onPrev();  return; }
      if (e.key === "ArrowRight") { onNext();  return; }
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, onPrev, onNext]);

  // Horizontal swipe to navigate — only fires when swipe is more horizontal than vertical
  function handleTouchStart(e: React.TouchEvent) {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    // Ignore if swipe is short or more vertical than horizontal
    if (Math.abs(dx) < 56 || Math.abs(dy) > Math.abs(dx) * 0.85) return;
    if (dx < 0) onNext(); else onPrev();
  }

  function handleShare() {
    if (!analysis) return;
    const text = [
      `${SIGN_SYMBOL[sign]} ${SIGN_TR[sign]} — ${dateLabel}`,
      "",
      `✦ Günün Enerjisi\n${analysis.energy}`,
      "",
      `♥ Aşk\n${analysis.love}`,
      "",
      `✧ Günlük Tavsiye\n${analysis.advice}`,
      "",
      "— Astrova ile paylaşıldı",
    ].join("\n");

    if (navigator.share) {
      void navigator.share({ text, title: `${SIGN_TR[sign]} Günlük Analiz` });
    } else {
      void navigator.clipboard.writeText(text);
    }
  }

  return (
    <div
      className="analysis-sheet"
      role="dialog"
      aria-label={`${SIGN_TR[sign]} günlük analiz`}
      aria-modal="true"
    >
      <div className="analysis-sheet__backdrop" onClick={onClose} aria-hidden="true" />

      <div
        className={`analysis-sheet__panel${isUserSign ? " analysis-sheet__panel--user-sign" : ""}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Drag handle */}
        <div className="analysis-sheet__handle" aria-hidden="true" />

        {/* Navigation row */}
        <div className="analysis-sheet__nav" role="navigation" aria-label="Burçlar arası gezinme">
          <button
            type="button"
            className="analysis-sheet__nav-btn"
            onClick={onPrev}
            aria-label="Önceki burç"
            title="Önceki burç (←)"
          >
            ←
          </button>
          <span className="analysis-sheet__nav-counter">
            {signIndex + 1} / {totalSigns}
          </span>
          <button
            type="button"
            className="analysis-sheet__nav-btn"
            onClick={onNext}
            aria-label="Sonraki burç"
            title="Sonraki burç (→)"
          >
            →
          </button>
        </div>

        {/* Header */}
        <header className="analysis-sheet__header">
          <div className="analysis-sheet__sign-row">
            <span className="analysis-sheet__symbol" aria-hidden="true">
              {SIGN_SYMBOL[sign]}
            </span>
            <div className="analysis-sheet__sign-info">
              {isUserSign ? (
                <span className="analysis-sheet__user-badge">★ Senin Burcun</span>
              ) : null}
              <h2 className="analysis-sheet__sign-name">{SIGN_TR[sign]}</h2>
              <p className="analysis-sheet__sign-dates">{SIGN_DATES[sign]}</p>
            </div>
          </div>
          <p className="analysis-sheet__date">{dateLabel}</p>
        </header>

        {/* Loading state */}
        {isLoading ? (
          <div className="analysis-sheet__sections">
            <div className="analysis-sheet__generating">
              <span className="analysis-generating-dot" aria-hidden="true" />
              <span>Analiz hazırlanıyor...</span>
            </div>
            {SECTIONS.map(({ key, label, icon }) => (
              <SectionSkeleton key={key} icon={icon} label={label} sectionKey={key} />
            ))}
          </div>
        ) : error ? (
          /* Error state */
          <div className="analysis-sheet__error">
            <p className="analysis-sheet__error-icon" aria-hidden="true">✦</p>
            <p className="analysis-sheet__error-title">Analiz hazırlanamadı</p>
            <p className="analysis-sheet__error-msg">{error}</p>
            <button type="button" className="button" onClick={onRetry}>
              Tekrar dene
            </button>
          </div>
        ) : analysis ? (
          <>
            {/* Content sections */}
            <div className="analysis-sheet__sections">
              {SECTIONS.map(({ key, label, icon }) => {
                const text = analysis[key];
                if (!text) return null;
                return (
                  <div key={key} className={`analysis-section analysis-section--${key}`}>
                    <div className="analysis-section__header">
                      <span className="analysis-section__icon" aria-hidden="true">{icon}</span>
                      <span className="analysis-section__label">{label}</span>
                    </div>
                    <p className="analysis-section__text">{text}</p>
                  </div>
                );
              })}
            </div>

            {/* Lucky extras */}
            {(analysis.lucky_color || analysis.lucky_time || analysis.lucky_number || analysis.compatible_sign) ? (
              <div className="analysis-lucky">
                {analysis.lucky_color ? (
                  <div className="analysis-lucky__item">
                    <span className="analysis-lucky__label">Renk</span>
                    <span className="analysis-lucky__value">{analysis.lucky_color}</span>
                  </div>
                ) : null}
                {analysis.lucky_time ? (
                  <div className="analysis-lucky__item">
                    <span className="analysis-lucky__label">Saat</span>
                    <span className="analysis-lucky__value">{analysis.lucky_time}</span>
                  </div>
                ) : null}
                {analysis.lucky_number ? (
                  <div className="analysis-lucky__item">
                    <span className="analysis-lucky__label">Sayı</span>
                    <span className="analysis-lucky__value">{analysis.lucky_number}</span>
                  </div>
                ) : null}
                {analysis.compatible_sign ? (
                  <div className="analysis-lucky__item">
                    <span className="analysis-lucky__label">Uyum</span>
                    <span className="analysis-lucky__value">{analysis.compatible_sign}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Actions */}
            <div className="analysis-sheet__actions">
              <button
                type="button"
                className="button--ghost analysis-sheet__share-btn"
                onClick={handleShare}
              >
                Paylaş
              </button>
              <button
                type="button"
                className="analysis-sheet__close-btn"
                onClick={onClose}
                aria-label="Kapat"
              >
                ✕
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
