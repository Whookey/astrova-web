import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button-link";
import { requireCurrentUserProfile } from "@/lib/auth/guards";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getDailyHoroscopeSummary } from "@/lib/queries/astrology";

export const metadata: Metadata = {
  title: "Günlük Burcum",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DailyHoroscopePage() {
  const profile = await requireCurrentUserProfile("/gunluk-burcum");
  const summary = await getDailyHoroscopeSummary(profile.zodiac_sign);

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Günlük Burcum</span>
        <h1 className="page-title">Bugünkü {formatZodiacSign(profile.zodiac_sign)} yorumun</h1>
        <p className="page-copy">Günün enerjisini oku, yorumunu keşfet ve toplulukla paylaş.</p>
      </header>

      {summary ? (
        <section className="hero-card community-hero community-hero--compact">
          <span className="eyebrow">Günlük burcun hazır</span>
          <h2 className="page-title">{summary.headline || "Bugünkü enerjini keşfet"}</h2>
          <p className="page-copy">
            {summary.short_summary || "Bugünün enerjisini oku, yorumunu keşfet ve toplulukla paylaş."}
          </p>
          {summary.energy_hint ? <span className="pill">{summary.energy_hint}</span> : null}
          <div className="hero-actions">
            <ButtonLink href="/analiz">Detaylı Analiz</ButtonLink>
            <ButtonLink href={`/odalar/${profile.zodiac_sign}`} variant="ghost">
              Burç Odama Git
            </ButtonLink>
          </div>
        </section>
      ) : (
        <EmptyState
          icon="HZ"
          title="Günlük yorum henüz gelmedi."
          description="Bugünkü özet hazır olduğunda burada göreceksin."
        />
      )}
    </div>
  );
}
