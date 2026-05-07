import type { Metadata } from "next";
import { AnalysisRequestCard } from "@/components/analysis/analysis-request-card";
import { Card } from "@/components/ui/card";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getDailyHoroscopeSummary, getOwnDetailedAnalysis } from "@/lib/queries/astrology";

export const metadata: Metadata = {
  title: "Detaylı Analiz",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AnalysisPage() {
  const profile = await requireCurrentUserProfile("/analiz");
  const [summary, analysis] = await Promise.all([
    getDailyHoroscopeSummary(profile.zodiac_sign),
    getOwnDetailedAnalysis(profile.zodiac_sign),
  ]);

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Detaylı Analiz</span>
        <h1 className="page-title">{formatZodiacSign(profile.zodiac_sign)} için detaylı yorum</h1>
        <p className="page-copy">
          Daha uzun ve derin bir günlük yorum için analizini başlat. Her kullanıcıya 24 saatte 1 detaylı analiz hakkı verilir.
        </p>
      </header>

      <Card>
        <div className="meta-row">
          <span className="meta-chip">{formatZodiacSign(profile.zodiac_sign)}</span>
          <span className="meta-chip">Seviye {profile.star_level}</span>
          <span className="meta-chip">Toplam yıldız: {profile.total_stars ?? 0}</span>
        </div>
      </Card>

      <AnalysisRequestCard
        zodiacSign={profile.zodiac_sign}
        summary={summary}
        initialAnalysis={analysis}
      />
    </div>
  );
}
