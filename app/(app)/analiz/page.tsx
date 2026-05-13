import type { Metadata } from "next";
import { DailyAnalysisReader } from "@/components/analysis/daily-analysis-reader";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getSharedDailyAnalysis } from "@/lib/queries/astrology";

export const metadata: Metadata = {
  title: "Detaylı Analiz",
  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  searchParams: Promise<{ sign?: string }>;
};

const zodiacSymbols: Record<ZodiacSign, string> = {
  aries: "♈",
  taurus: "♉",
  gemini: "♊",
  cancer: "♋",
  leo: "♌",
  virgo: "♍",
  libra: "♎",
  scorpio: "♏",
  sagittarius: "♐",
  capricorn: "♑",
  aquarius: "♒",
  pisces: "♓",
};

export default async function AnalysisPage({ searchParams }: PageProps) {
  const profile = await requireCurrentUserProfile("/analiz");
  const params = await searchParams;
  const signParam = String(params.sign ?? "").trim().toLowerCase();
  const selectedSign =
    (zodiacSigns.find((s) => s === signParam) ?? profile.zodiac_sign) as ZodiacSign;

  // Try to pre-load from shared cache (fast path)
  const preloadedAnalysis = await getSharedDailyAnalysis(selectedSign);

  const today = new Date().toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="page-stack">
      {/* Hero */}
      <header className="analysis-page-hero">
        <div className="analysis-page-hero__symbol" aria-hidden="true">
          {zodiacSymbols[selectedSign]}
        </div>
        <div className="analysis-page-hero__copy">
          <span className="eyebrow">Detaylı Günlük Analiz</span>
          <h1 className="page-title">{formatZodiacSign(selectedSign)}</h1>
          <p className="page-copy">{today}</p>
        </div>
      </header>

      {/* Reading experience — server-passes cache hit, client fetches if missed */}
      <DailyAnalysisReader
        key={selectedSign}
        sign={selectedSign}
        userSign={profile.zodiac_sign}
        initialAnalysis={preloadedAnalysis}
      />
    </div>
  );
}
