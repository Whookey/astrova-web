import type { Metadata } from "next";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { ZodiacGrid } from "@/components/analysis/zodiac-grid";
import { getTodayZodiacAnalyses } from "@/lib/queries/astrology";

export const metadata: Metadata = {
  title: "Detaylı Analiz",
  description: "12 burcun günlük astroloji analizi. Kendi burcunu keşfet, diğer burçları incele.",
  robots: { index: false, follow: false },
};

export default async function AnalizPage() {
  const [profile, analyses] = await Promise.all([
    requireCurrentUserProfile("/analiz"),
    getTodayZodiacAnalyses(),
  ]);

  const today = new Date().toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const isReady = analyses.length > 0;

  return (
    <div className="analiz-page">
      {/* Hero */}
      <header className="analiz-hero">
        <div className="analiz-hero__eyebrow">
          <span className="analiz-hero__dot" aria-hidden="true" />
          Günlük Astroloji
        </div>
        <h1 className="analiz-hero__title">Günlük Analizler</h1>
        <p className="analiz-hero__date">{today}</p>
        {!isReady ? (
          <p className="analiz-hero__notice">
            Bugünün analizleri hazırlanıyor. Kısa süre içinde burada görünecek.
          </p>
        ) : (
          <p className="analiz-hero__sub">
            Kendi burcun öne çıkarılmış — diğer tüm burçları da inceleyebilirsin.
          </p>
        )}
      </header>

      {/* 12-sign grid */}
      <ZodiacGrid analyses={analyses} userSign={profile.zodiac_sign} />
    </div>
  );
}
