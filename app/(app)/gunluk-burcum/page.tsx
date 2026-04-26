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
        <h1 className="page-title">Bugünkü {formatZodiacSign(profile.zodiac_sign)} yorumu</h1>
        <p className="page-copy">Günün akışını kısa ve net bir özetle gör.</p>
      </header>

      {summary ? (
        <section className="card page-stack">
          <h2 className="section-title">{summary.headline || "Bugünkü enerjin"}</h2>
          <p className="page-copy">
            {summary.short_summary || "Bugünkü kısa özet birazdan güncellenecek."}
          </p>
          {summary.is_fallback ? (
            <p className="tiny-copy">Bugünkü tam yorum henüz hazır değil. Şimdilik kısa özete göz atabilirsin.</p>
          ) : null}
          {summary.energy_hint ? <span className="pill">{summary.energy_hint}</span> : null}
          <div className="inline-actions">
            {summary.is_fallback ? (
              <ButtonLink href="/" variant="ghost">
                Kısa özete dön
              </ButtonLink>
            ) : null}
            <ButtonLink href="/analiz">Detaylı analiz al</ButtonLink>
            <ButtonLink href={`/odalar/${profile.zodiac_sign}`} variant="ghost">
              Burç odana git
            </ButtonLink>
          </div>
        </section>
      ) : (
        <EmptyState
          icon="HZ"
          title="Bugünkü tam yorum henüz hazır değil."
          description="Kısa özet gün içinde burada görünecek."
          action={<ButtonLink href="/analiz">Detaylı analiz al</ButtonLink>}
        />
      )}
    </div>
  );
}
