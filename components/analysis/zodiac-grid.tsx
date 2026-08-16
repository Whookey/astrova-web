"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ZodiacDailyAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { zodiacSigns } from "@/lib/domain/astrova";
import { AnalysisModal } from "./analysis-modal";

// ---------------------------------------------------------------------------
// Sign metadata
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

const SIGN_ELEMENT: Record<ZodiacSign, "fire" | "earth" | "air" | "water"> = {
  aries: "fire", leo: "fire", sagittarius: "fire",
  taurus: "earth", virgo: "earth", capricorn: "earth",
  gemini: "air", libra: "air", aquarius: "air",
  cancer: "water", scorpio: "water", pisces: "water",
};

// ---------------------------------------------------------------------------
// API response shape
// ---------------------------------------------------------------------------

type SignApiResponse = {
  success?: boolean;
  data?: { analysis?: ZodiacDailyAnalysis; source?: string } | null;
  error?: { code?: string; message?: string } | string;
};

// ---------------------------------------------------------------------------
// Card component — always clickable, shows skeleton if not loaded
// ---------------------------------------------------------------------------

function ZodiacCard({
  sign, analysis, isUserSign, isLoading, onClick,
}: {
  sign: ZodiacSign;
  analysis: ZodiacDailyAnalysis | null;
  isUserSign: boolean;
  isLoading: boolean;
  onClick: () => void;
}) {
  const element = SIGN_ELEMENT[sign];
  const hasContent = Boolean(analysis);

  return (
    <button
      type="button"
      className={[
        "zodiac-card",
        `zodiac-card--${element}`,
        isUserSign ? "zodiac-card--user-sign" : "",
        !hasContent && !isLoading ? "zodiac-card--not-loaded" : "",
      ].filter(Boolean).join(" ")}
      onClick={onClick}
      aria-label={`${SIGN_TR[sign]} günlük analizini ${hasContent ? "gör" : "hazırla"}`}
    >
      {isUserSign ? (
        <div className="zodiac-card__user-badge">
          <span aria-hidden="true">★</span> Senin Burcun
        </div>
      ) : null}

      <div className="zodiac-card__symbol" aria-hidden="true">
        {SIGN_SYMBOL[sign]}
      </div>

      <div className="zodiac-card__meta">
        <strong className="zodiac-card__name">{SIGN_TR[sign]}</strong>
        <span className="zodiac-card__dates">{SIGN_DATES[sign]}</span>
      </div>

      {isLoading ? (
        <div className="zodiac-card__loading-indicator" aria-label="Hazırlanıyor">
          <span className="zodiac-card__loading-dot" />
          <span className="zodiac-card__loading-dot" />
          <span className="zodiac-card__loading-dot" />
        </div>
      ) : hasContent ? (
        <>
          <p className="zodiac-card__preview">{analysis!.energy}</p>
          <span className="zodiac-card__cta" aria-hidden="true">Analize bak →</span>
        </>
      ) : (
        <p className="zodiac-card__tap-hint">Analizi görüntüle →</p>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Grid — main export
// ---------------------------------------------------------------------------

type Props = {
  analyses: ZodiacDailyAnalysis[];
  userSign: ZodiacSign;
  // When set (via /analiz?sign=...), that sign's modal opens on arrival.
  focusSign?: ZodiacSign | null;
};

export function ZodiacGrid({ analyses, userSign, focusSign = null }: Readonly<Props>) {
  // Client-side map: grows as analyses are generated on demand
  const [bySign, setBySign] = useState<Map<ZodiacSign, ZodiacDailyAnalysis>>(
    () => new Map(analyses.map((a) => [a.zodiac_sign, a])),
  );
  // Set of signs currently being generated. A deep-linked sign that has no
  // cached analysis starts in the loading state during the very first render,
  // so the modal never flashes an empty body before the request begins.
  const [loading, setLoading] = useState<Set<ZodiacSign>>(() =>
    focusSign && !analyses.some((item) => item.zodiac_sign === focusSign)
      ? new Set<ZodiacSign>([focusSign])
      : new Set<ZodiacSign>(),
  );
  // Per-sign error messages
  const [errors, setErrors] = useState<Map<ZodiacSign, string>>(() => new Map());
  // Currently open sign (modal) — deep link decides the initial value.
  const [selected, setSelected] = useState<ZodiacSign | null>(focusSign);

  // Ordered list: user's sign first, then zodiac order
  const ordered: ZodiacSign[] = [
    userSign,
    ...zodiacSigns.filter((s) => s !== userSign),
  ];

  // ---------------------------------------------------------------------------
  // Generation — called when a sign has no cached analysis yet
  // ---------------------------------------------------------------------------
  // Network half of generation. Every state update here happens after an await,
  // which is what lets the deep-link effect below call it without synchronously
  // setting state from an effect body.
  const runGeneration = useCallback(async (sign: ZodiacSign) => {
    try {
      const res = await fetch("/api/analiz/sign", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sign }),
        signal: AbortSignal.timeout(35_000),
      });
      const payload = (await res.json()) as SignApiResponse;

      if (!res.ok || !payload.data?.analysis) {
        const msg =
          typeof payload.error === "string"
            ? payload.error
            : (payload.error?.message ?? "Analiz hazırlanamadı. Tekrar dene.");
        setErrors((prev) => new Map([...prev, [sign, msg]]));
      } else {
        setBySign((prev) => new Map([...prev, [sign, payload.data!.analysis!]]));
      }
    } catch {
      setErrors((prev) => new Map([...prev, [sign, "Bağlantı hatası. Tekrar dene."]]));
    } finally {
      setLoading((prev) => { const s = new Set(prev); s.delete(sign); return s; });
    }
  }, []);

  // Event-driven entry point: marks the sign busy immediately, then fetches.
  const generateSign = useCallback(
    (sign: ZodiacSign) => {
      setLoading((prev) => new Set([...prev, sign]));
      setErrors((prev) => { const m = new Map(prev); m.delete(sign); return m; });
      void runGeneration(sign);
    },
    [runGeneration],
  );

  // ---------------------------------------------------------------------------
  // Open a sign: show modal immediately, trigger generation if needed
  // ---------------------------------------------------------------------------
  function openSign(sign: ZodiacSign) {
    setSelected(sign);
    if (!bySign.has(sign) && !loading.has(sign)) {
      void generateSign(sign);
    }
  }

  // ---------------------------------------------------------------------------
  // Navigation between signs (while modal is open)
  // ---------------------------------------------------------------------------
  function navigateTo(direction: 1 | -1) {
    if (!selected) return;
    const idx = ordered.indexOf(selected);
    const next = ordered[(idx + direction + ordered.length) % ordered.length];
    openSign(next);
  }

  // Kick off the fetch for a deep-linked sign exactly once. `selected` and
  // `loading` were already seeded for it in the useState initializers above, so
  // this effect only performs the request.
  const focusFetchStartedRef = useRef(false);
  useEffect(() => {
    if (!focusSign || focusFetchStartedRef.current) return;
    focusFetchStartedRef.current = true;
    if (bySign.has(focusSign)) return;

    // Start the request from a timer callback rather than the effect body, so
    // the resulting state updates land in their own task instead of cascading
    // out of this commit.
    const timerId = window.setTimeout(() => void runGeneration(focusSign), 0);
    return () => window.clearTimeout(timerId);
  }, [focusSign, bySign, runGeneration]);

  // ---------------------------------------------------------------------------
  // Derived state for modal
  // ---------------------------------------------------------------------------
  const selectedIdx = selected ? ordered.indexOf(selected) : 0;

  return (
    <>
      <div className="zodiac-grid" role="list">
        {ordered.map((sign) => (
          <div key={sign} role="listitem">
            <ZodiacCard
              sign={sign}
              analysis={bySign.get(sign) ?? null}
              isUserSign={sign === userSign}
              isLoading={loading.has(sign)}
              onClick={() => openSign(sign)}
            />
          </div>
        ))}
      </div>

      {selected !== null ? (
        <AnalysisModal
          sign={selected}
          isUserSign={selected === userSign}
          analysis={bySign.get(selected) ?? null}
          isLoading={loading.has(selected)}
          error={errors.get(selected) ?? null}
          signIndex={selectedIdx}
          totalSigns={ordered.length}
          onClose={() => setSelected(null)}
          onPrev={() => navigateTo(-1)}
          onNext={() => navigateTo(1)}
          onRetry={() => void generateSign(selected)}
        />
      ) : null}
    </>
  );
}
