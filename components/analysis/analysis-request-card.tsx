"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { DailyHoroscopeAnalysis, ZodiacSign } from "@/lib/domain/astrova";
import { zodiacSigns } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";

type Props = {
  zodiacSign: ZodiacSign;
  userZodiacSign: ZodiacSign;
  initialAnalysis: DailyHoroscopeAnalysis | null;
  todayUsedAnalysis: DailyHoroscopeAnalysis | null;
};

type AnalysisApiPayload = {
  success?: boolean;
  data?: {
    analysis?: DailyHoroscopeAnalysis;
    source?: "existing" | "generated";
    usedAnalysis?: DailyHoroscopeAnalysis | null;
  } | null;
  error?: { code?: string; message?: string } | string;
};

function toFriendlyError(message: string) {
  const value = message.toLowerCase();
  if (value.includes("hakkını") || value.includes("yarın")) return message;
  return "Analiz oluşturulamadı. Lütfen biraz sonra tekrar dene.";
}

function isSameSign(analysis: DailyHoroscopeAnalysis | null, sign: ZodiacSign) {
  return Boolean(analysis && analysis.zodiac_sign === sign);
}

function sectionValue(value: string | undefined) {
  if (!value) return "";
  const text = value.trim();
  return text.length > 0 ? text : "";
}

export function AnalysisRequestCard({ zodiacSign, userZodiacSign, initialAnalysis, todayUsedAnalysis }: Readonly<Props>) {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<DailyHoroscopeAnalysis | null>(initialAnalysis);
  const [usedTodayAnalysis, setUsedTodayAnalysis] = useState<DailyHoroscopeAnalysis | null>(todayUsedAnalysis);
  const [busy, setBusy] = useState(false);
  const [switchingSign, setSwitchingSign] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaLocked, setQuotaLocked] = useState(false);

  const selectedHasAnalysis = isSameSign(analysis, zodiacSign);
  const usedByOtherSign = useMemo(() => {
    if (!usedTodayAnalysis) return false;
    return usedTodayAnalysis.zodiac_sign !== zodiacSign;
  }, [usedTodayAnalysis, zodiacSign]);

  const canGenerate = !busy && !switchingSign && !selectedHasAnalysis && !usedByOtherSign && !quotaLocked;

  async function handleGenerate() {
    if (!canGenerate) return;
    setBusy(true);
    setError(null);
    setQuotaLocked(false);

    try {
      const response = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zodiacSign }),
      });

      const payload = (await response.json()) as AnalysisApiPayload;
      const nextAnalysis = payload.data?.analysis ?? null;
      const nextUsed = payload.data?.usedAnalysis ?? null;
      const message = typeof payload.error === "string" ? payload.error : payload.error?.message;

      if (!response.ok || !nextAnalysis) {
        throw new Error(message ?? "Analiz oluşturulamadı. Lütfen biraz sonra tekrar dene.");
      }

      setAnalysis(nextAnalysis);
      setUsedTodayAnalysis(nextUsed || nextAnalysis);
    } catch (requestError) {
      const raw = requestError instanceof Error ? requestError.message : "";
      const friendly = toFriendlyError(raw);
      if (friendly.toLowerCase().includes("hakkını") && friendly.toLowerCase().includes("yarın")) {
        setQuotaLocked(true);
      }
      setError(friendly);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="card page-stack">
        <div className="field">
          <label htmlFor="analysis-sign-select">Analiz burcu</label>
          <select
            id="analysis-sign-select"
            value={zodiacSign}
            onChange={(event) => {
              const next = event.target.value as ZodiacSign;
              if (next === zodiacSign) return;
              setSwitchingSign(true);
              setAnalysis(null);
              setError(null);
              router.push(`/analiz?sign=${next}`);
            }}
            disabled={busy}
          >
            {zodiacSigns.map((sign) => (
              <option key={sign} value={sign}>
                {formatZodiacSign(sign)}{sign === userZodiacSign ? " (Profil burcun)" : ""}
              </option>
            ))}
          </select>
          <span className="tiny-copy">Profil burcun: {formatZodiacSign(userZodiacSign)}</span>
        </div>

        <div className="section-row">
          <div className="page-stack">
            <strong className="author-name">Detaylı yorum</strong>
            {switchingSign ? <span className="muted">Analiz yükleniyor...</span> : null}
            {!switchingSign && !selectedHasAnalysis && !usedByOtherSign ? (
              <span className="muted">Bugünün detaylı analizini oluştur.</span>
            ) : null}
            {!switchingSign && selectedHasAnalysis ? (
              <span className="muted">Bugünkü analizin: {formatZodiacSign(zodiacSign)}</span>
            ) : null}
            {!switchingSign && usedByOtherSign ? (
              <span className="muted">
                Bugünkü detaylı analiz hakkını {formatZodiacSign(usedTodayAnalysis?.zodiac_sign as ZodiacSign)} için kullandın. Yarın tekrar deneyebilirsin.
              </span>
            ) : null}
          </div>
          <button className="button" type="button" onClick={handleGenerate} disabled={!canGenerate}>
            {busy
              ? "Analizin hazırlanıyor..."
              : selectedHasAnalysis
                ? "Bugünkü analiz hazır"
                : quotaLocked
                  ? "Bugünkü hak kullanıldı"
                  : "Bugünün detaylı analizini oluştur"}
          </button>
        </div>

        <div className="message page-stack">
          <strong>Günlük hak: 1 detaylı analiz</strong>
          {usedByOtherSign ? (
            <span className="tiny-copy">
              Bugünkü analizin: {formatZodiacSign(usedTodayAnalysis?.zodiac_sign as ZodiacSign)}
            </span>
          ) : null}
        </div>

        {error ? <p className="message--error">{error}</p> : null}
      </div>

      {selectedHasAnalysis ? (
        <div className="settings-grid">
          <div className="settings-item">
            <strong>Kısa özet</strong>
            <span className="muted">{sectionValue(analysis?.summary)}</span>
          </div>
          <div className="settings-item">
            <strong>Genel enerji</strong>
            <span className="muted">{sectionValue(analysis?.general)}</span>
          </div>
          <div className="settings-item">
            <strong>Aşk</strong>
            <span className="muted">{sectionValue(analysis?.love)}</span>
          </div>
          <div className="settings-item">
            <strong>Sosyal alan</strong>
            <span className="muted">{sectionValue(analysis?.social)}</span>
          </div>
          <div className="settings-item">
            <strong>İş ve hedefler</strong>
            <span className="muted">{sectionValue(analysis?.career)}</span>
          </div>
          <div className="settings-item">
            <strong>Para</strong>
            <span className="muted">{sectionValue(analysis?.money)}</span>
          </div>
          <div className="settings-item">
            <strong>Bugün için not</strong>
            <span className="muted">{sectionValue(analysis?.advice)}</span>
          </div>
          <div className="settings-item">
            <strong>Şanslı saat</strong>
            <span className="muted">{sectionValue(analysis?.lucky_time)}</span>
          </div>
          <div className="settings-item">
            <strong>Uyumlu enerji</strong>
            <span className="muted">{sectionValue(analysis?.compatible_energy)}</span>
          </div>
          <div className="settings-item">
            <strong>Dikkat etmen gereken konu</strong>
            <span className="muted">{sectionValue(analysis?.watch_out)}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
