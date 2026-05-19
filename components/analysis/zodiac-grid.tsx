"use client";

import { useCallback, useState } from "react";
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
};

export function ZodiacGrid({ analyses, userSign }: Readonly<Props>) {
  // Client-side map: grows as analyses are generated on demand
  const [bySign, setBySign] = useState<Map<ZodiacSign, ZodiacDailyAnalysis>>(
    () => new Map(analyses.map((a) => [a.zodiac_sign, a])),
  );
  // Set of signs currently being generated
  const [loading, setLoading] = useState<Set<ZodiacSign>>(new Set);
  // Per-sign error messages
  const [errors, setErrors] = useState<Map<ZodiacSign, string>>(new Map);
  // Currently open sign (modal)
  const [selected, setSelected] = useState<ZodiacSign | null>(null);

  // Ordered list: user's sign first, then zodiac order
  const ordered: ZodiacSign[] = [
    userSign,
    ...zodiacSigns.filter((s) => s !== userSign),
  ];

  // ---------------------------------------------------------------------------
  // Generation — called when a sign has no cached analysis yet
  // ---------------------------------------------------------------------------
  const generateSign = useCallback(async (sign: ZodiacSign) => {
    setLoading((prev) => new Set([...prev, sign]));
    setErrors((prev) => { const m = new Map(prev); m.delete(sign); return m; });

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
