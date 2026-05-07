import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CommunityFeedShell } from "@/components/feed/community-feed-shell";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { formatZodiacSign } from "@/lib/format/astrova";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { getCompatibleSigns } from "@/lib/astrology/compatibility";
import { getRoomDescription } from "@/lib/queries/astrology";
import { getFeedPage } from "@/lib/queries/community";
import { getCurrentUserProfile } from "@/lib/queries/profiles";

type PageProps = {
  params: Promise<{ burc: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { burc } = await params;
  return {
    title: `${formatZodiacSign(burc)} Odası`,
  };
}

export default async function RoomDetailPage({ params }: PageProps) {
  const { burc } = await params;
  if (!zodiacSigns.includes(burc as ZodiacSign)) {
    notFound();
  }

  const sign = burc as ZodiacSign;
  const [currentProfile, feedPage] = await Promise.all([
    getCurrentUserProfile(),
    getFeedPage({ roomSign: sign }),
  ]);
  const compatibilityMatch = currentProfile
    ? getCompatibleSigns(currentProfile.zodiac_sign).find((entry) => entry.sign === sign)
    : null;

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">{formatZodiacSign(sign)} Odası</span>
        <h1 className="page-title">{formatZodiacSign(sign)} odası</h1>
        <p className="page-copy">{getRoomDescription(sign)}</p>
      </header>

      <div className="inline-actions">
        {currentProfile ? (
          compatibilityMatch ? (
            <span className="meta-chip">Seninle uyum: %{compatibilityMatch.score}</span>
          ) : (
            <span className="meta-chip">Uyum puanı: Orta</span>
          )
        ) : null}
        <ButtonLink href="/analiz">Detaylı analiz al</ButtonLink>
        <ButtonLink href="/odalar" variant="ghost">
          Tüm odalar
        </ButtonLink>
      </div>

      {currentProfile ? (
        <CommunityFeedShell
          currentProfile={currentProfile}
          initialPage={feedPage}
          roomSign={sign}
          promptTitle="Bugün bu odada neler konuşuluyor?"
        />
      ) : (
        <EmptyState
          icon="AUTH"
          title="Bu odada paylaşım yapmak için giriş yap."
          description="Giriş yaptıktan sonra odada hemen paylaşım yapabilirsin."
        />
      )}
      {!currentProfile ? (
        <CommunityFeedShell
          currentProfile={currentProfile}
          initialPage={feedPage}
          roomSign={sign}
          showComposer={false}
        />
      ) : null}
    </div>
  );
}
