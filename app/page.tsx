import type { Metadata } from "next";
import { CreatePostForm } from "@/components/feed/create-post-form";
import { FeedTimeline } from "@/components/feed/feed-timeline";
import { CommunitySidebar } from "@/components/layout/community-sidebar";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionTitle } from "@/components/ui/section-title";
import { publicEnvAvailable } from "@/lib/config/env";
import type { ZodiacRoomSummary } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";
import { getDailyHoroscopeSummary, getZodiacRoomSummaries } from "@/lib/queries/astrology";
import { getFeedPage } from "@/lib/queries/community";
import { getCurrentUserProfile, getDiscoverProfiles } from "@/lib/queries/profiles";

export const metadata: Metadata = {
  title: "Ana Sayfa",
  description:
    "Burcunla başla, yıldızını yükselt. Astrova'da günlük yorumunu gör, odalara katıl ve gerçek topluluğa bağlan.",
};

function RoomList({ rooms }: Readonly<{ rooms: ZodiacRoomSummary[] }>) {
  return (
    <div className="sidebar-list">
      {rooms.slice(0, 4).map((room) => (
        <a key={room.sign} href={`/odalar/${room.sign}`} className="sidebar-row">
          <div className="sidebar-row__copy">
            <strong className="author-name">{room.name}</strong>
            <span className="author-handle">{room.description}</span>
          </div>
          <span className="tiny-copy">
            {room.postCount !== null ? `${room.postCount} paylaşım` : ""}
          </span>
        </a>
      ))}
    </div>
  );
}

export default async function HomePage() {
  const [currentProfile, feedPage, suggestedProfiles, rooms] = publicEnvAvailable
    ? await Promise.all([
        getCurrentUserProfile(),
        getFeedPage(),
        getDiscoverProfiles(),
        getZodiacRoomSummaries(),
      ])
    : [null, { posts: [], hasMore: false, nextOffset: 0 }, [], []];
  const dailySummary = currentProfile
    ? await getDailyHoroscopeSummary(currentProfile.zodiac_sign)
    : null;

  return (
    <div className="page-stack">
      {currentProfile ? (
        <section className="hero-card community-hero community-hero--compact">
          <span className="eyebrow">Günlük burcun hazır</span>
          <h1 className="page-title">
            {dailySummary
              ? `Bugünkü ${formatZodiacSign(currentProfile.zodiac_sign)} yorumunu oku`
              : "Günlük burcun hazır"}
          </h1>
          <p className="page-copy">
            {dailySummary?.short_summary ||
              "Bugünün enerjisini oku, yorumunu keşfet ve toplulukla paylaş."}
          </p>
          <div className="hero-actions">
            <ButtonLink href="/gunluk-burcum">Günlük Burcumu Gör</ButtonLink>
            <ButtonLink href="/odalar" variant="ghost">
              Burç Odaları
            </ButtonLink>
            <ButtonLink href="/analiz" variant="ghost">
              Detaylı Analiz
            </ButtonLink>
          </div>
        </section>
      ) : (
        <section className="hero-card community-hero">
          <span className="eyebrow">Astrova topluluğu</span>
          <h1 className="page-title">Burcunla başla, yıldızını yükselt.</h1>
          <p className="page-copy">
            Tek hesapla web ve mobilde aynı profil, aynı arkadaşlar, aynı gönderiler ve
            aynı astroloji deneyimi seni bekliyor.
          </p>
          <div className="hero-actions">
            <ButtonLink href="/giris">Giriş Yap</ButtonLink>
            <ButtonLink href="/kayit-ol" variant="ghost">
              Kayıt Ol
            </ButtonLink>
          </div>
        </section>
      )}

      <div className="community-layout">
        <div className="page-stack">
          {!publicEnvAvailable ? (
            <EmptyState
              icon="ENV"
              title="Topluluk bağlantısı henüz hazır değil."
              description="Gerçek topluluk akışlarını açmak için gerekli Supabase istemci ayarları eksik."
              action={<ButtonLink href="/kayit-ol">Kayıt ol</ButtonLink>}
            />
          ) : (
            <>
              {currentProfile ? (
                <>
                  <section className="card page-stack">
                    <SectionTitle
                      title="Burç Odaları"
                      copy="Bugün burcunda neler konuşuluyor? Gerçek oda akışlarına tek dokunuşla geç."
                    />
                    <RoomList rooms={rooms} />
                  </section>
                  <CreatePostForm currentProfile={currentProfile} />
                </>
              ) : (
                <section className="card page-stack public-preview-card">
                  <SectionTitle
                    title="Topluluktan öne çıkanlar"
                    copy="Açık gönderiler gerçek verilerden yüklenir. Katıldığında beğeni, yorum ve arkadaşlık hareketlerin aynı hesabında görünür."
                  />
                </section>
              )}

              <div className="page-stack">
                <SectionTitle
                  title={currentProfile ? "Topluluk" : "Herkese açık paylaşımlar"}
                  copy={
                    currentProfile
                      ? "Günlük yorumun, odaların ve gerçek topluluk akışın aynı sayfada."
                      : "Gizlilik kurallarına uygun gerçek topluluk gönderileri burada görünür."
                  }
                />
                <FeedTimeline
                  key={`${feedPage.nextOffset}-${feedPage.posts[0]?.id ?? "empty"}`}
                  initialPage={feedPage}
                  isAuthenticated={Boolean(currentProfile)}
                />
              </div>

              {!currentProfile ? (
                <section className="card page-stack">
                  <SectionTitle
                    title="Burç Odaları"
                    copy="Bugün hangi odada daha çok hareket var, hızlıca göz at ve doğrudan ilgili akışa geç."
                  />
                  <RoomList rooms={rooms} />
                </section>
              ) : null}
            </>
          )}
        </div>

        <CommunitySidebar
          currentProfile={currentProfile}
          feedPosts={feedPage.posts}
          rooms={rooms}
          suggestedProfiles={suggestedProfiles}
        />
      </div>
    </div>
  );
}
