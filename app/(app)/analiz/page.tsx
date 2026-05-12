import type { Metadata } from "next";
import { AnalysisRequestCard } from "@/components/analysis/analysis-request-card";
import { Card } from "@/components/ui/card";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getOwnDetailedAnalysis } from "@/lib/queries/astrology";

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

export default async function AnalysisPage({ searchParams }: PageProps) {
  const profile = await requireCurrentUserProfile("/analiz");
  const params = await searchParams;
  const signParam = String(params.sign ?? "").trim().toLowerCase();
  const selectedSign = (zodiacSigns.find((sign) => sign === signParam) ?? profile.zodiac_sign) as ZodiacSign;

  const analysisState = await getOwnDetailedAnalysis(selectedSign);

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Detaylı Analiz</span>
        <h1 className="page-title">{formatZodiacSign(selectedSign)} için detaylı yorum</h1>
        <p className="page-copy">
          Burcunu seçerek daha uzun ve derin bir günlük yorum alabilirsin. Her kullanıcıya 24 saatte 1 detaylı analiz hakkı verilir.
        </p>
      </header>

      <Card>
        <div className="meta-row">
          <span className="meta-chip">Seçili burç: {formatZodiacSign(selectedSign)}</span>
          <span className="meta-chip">Seviye {profile.star_level}</span>
          <span className="meta-chip">Toplam yıldız: {profile.total_stars ?? 0}</span>
        </div>
      </Card>

      <AnalysisRequestCard
        key={selectedSign}
        zodiacSign={selectedSign}
        userZodiacSign={profile.zodiac_sign}
        initialAnalysis={analysisState?.selectedAnalysis ?? null}
        todayUsedAnalysis={analysisState?.todayAnalysis ?? null}
      />
    </div>
  );
}
