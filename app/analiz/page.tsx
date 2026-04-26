import type { Metadata } from "next";
import { AnalysisRequestCard } from "@/components/analysis/analysis-request-card";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/section-title";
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
        <h1 className="page-title">Sana özel astrolojik yorum</h1>
        <p className="page-copy">
          {formatZodiacSign(profile.zodiac_sign)} burcu için premium hissiyatlı, güvenli ve tek dokunuşla erişilen analiz alanı.
        </p>
      </header>

      <div className="settings-grid">
        <Card>
          <SectionTitle title="Analiz türleri" />
          <div className="settings-list">
            <div className="settings-item"><strong>Günlük Detaylı Analiz</strong></div>
            <div className="settings-item"><strong>Kişilik Analizi</strong></div>
            <div className="settings-item"><strong>Aşk ve Uyum Analizi</strong></div>
            <div className="settings-item"><strong>Kariyer ve Para Analizi</strong></div>
            <div className="settings-item"><strong>Haftalık Enerji Analizi</strong></div>
          </div>
        </Card>
        <Card>
          <SectionTitle title="Kimlik kartın" />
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
              <span className="muted">{profile.total_stars ?? "Yıldız seviyesi henüz oluşmadı"}</span>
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
