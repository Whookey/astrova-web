import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CreatePostForm } from "@/components/feed/create-post-form";
import { FeedTimeline } from "@/components/feed/feed-timeline";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { formatZodiacSign } from "@/lib/format/astrova";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { getDailyHoroscopeSummary, getRoomDescription } from "@/lib/queries/astrology";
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
  const [currentProfile, feedPage, summary] = await Promise.all([
    getCurrentUserProfile(),
    getFeedPage({ roomSign: sign }),
    getDailyHoroscopeSummary(sign),
  ]);

  return (
    <div className="page-stack">
      <section className="hero-card community-hero community-hero--compact">
        <span className="eyebrow">{formatZodiacSign(sign)} Odası</span>
        <h1 className="page-title">{formatZodiacSign(sign)} odasına hoş geldin</h1>
        <p className="page-copy">{getRoomDescription(sign)}</p>
        {summary?.short_summary ? <p className="page-copy">{summary.short_summary}</p> : null}
        <div className="hero-actions">
          <ButtonLink href="/analiz">Bu burç için detaylı analiz al</ButtonLink>
          <ButtonLink href="/odalar" variant="ghost">
            Tüm odalar
          </ButtonLink>
        </div>
      </section>

      {currentProfile ? (
        <CreatePostForm
          currentProfile={currentProfile}
          roomSign={sign}
          promptTitle="Günün Burç Sorusu: Bugün bu enerjini en çok nerede hissettin?"
        />
      ) : (
        <EmptyState
          icon="AUTH"
          title="Bu odada paylaşım yapmak için giriş yap."
          description="Okuyabilir, giriş yaptığında gerçek odada paylaşım yapabilirsin."
        />
      )}

      <FeedTimeline
        initialPage={feedPage}
        isAuthenticated={Boolean(currentProfile)}
        roomSign={sign}
      />
    </div>
  );
}
