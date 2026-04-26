import type { Metadata } from "next";
import { AnalysisRequestCard } from "@/components/analysis/analysis-request-card";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/section-title";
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
        <h1 className="page-title">Bugün senin için ne söylüyor?</h1>
        <p className="page-copy">
          {formatZodiacSign(profile.zodiac_sign)} burcu için hazırlanmış kısa ve net yorumlar burada.
        </p>
      </header>

      <div className="settings-grid">
        <Card>
          <SectionTitle title="Sende neler var?" />
          <div className="settings-list">
            <div className="settings-item">
              <strong>Günlük yorum</strong>
            </div>
            <div className="settings-item">
              <strong>Aşk ve iletişim</strong>
            </div>
            <div className="settings-item">
              <strong>İş ve para</strong>
            </div>
          </div>
        </Card>
        <Card>
          <SectionTitle title="Profil özeti" />
          <div className="settings-list">
            <div className="settings-item">
              <strong>Burcun</strong>
              <span className="muted">{formatZodiacSign(profile.zodiac_sign)}</span>
            </div>
            <div className="settings-item">
              <strong>Yıldız Seviyesi</strong>
              <span className="muted">{profile.star_level}</span>
            </div>
            <div className="settings-item">
              <strong>Toplam Yıldız</strong>
              <span className="muted">{profile.total_stars ?? "Henüz görünmüyor"}</span>
            </div>
          </div>
        </Card>
      </div>

      <AnalysisRequestCard
        zodiacSign={profile.zodiac_sign}
        summary={summary}
        initialAnalysis={analysis}
      />
    </div>
  );
}
