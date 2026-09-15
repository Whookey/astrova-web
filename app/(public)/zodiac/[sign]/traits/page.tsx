import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { ToolLinks } from "@/components/public/tool-links";
import { ReportCta } from "@/components/public/report-cta";
import { getZodiacProfile } from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type PageProps = { params: Promise<{ sign: string }> };

// Listedeki parametreler burcun/konunun tamami; disinda kalan bir deger
// gecerli bir sayfa degil. dynamicParams acikken Next bunlari istek aninda
// uretmeye calisiyordu: sayfa notFound() cagirsa bile yanit 200 donuyor ve
// arama motoru bunu "soft 404" olarak sayiyordu. Kapali olunca Next listede
// olmayan her parametreye render'a hic girmeden gercek 404 veriyor.
export const dynamicParams = false;

export async function generateStaticParams() {
  return zodiacSigns.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign } = await params;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  return withPublicMetadata({
    pathname: `/zodiac/${safeSign}/traits`,
    title: `${profile.names.tr} Kişilik Özellikleri`,
    description: `${profile.names.tr} burcunun güçlü yanları, ilişki dili ve günlük hayata yansıyan eğilimleri.`,
  });
}

export default async function TraitsPage({ params }: PageProps) {
  const { sign } = await params;
  if (!zodiacSigns.includes(sign as ZodiacSign)) notFound();
  const safeSign = sign as ZodiacSign;
  const profile = getZodiacProfile(safeSign);

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burçlar", href: "/zodiac" },
          { label: profile.names.tr, href: `/zodiac/${safeSign}` },
          { label: "Kişilik", href: `/zodiac/${safeSign}/traits` },
        ]}
      />
      <header className="page-header">
        <h1 className="page-title">{profile.names.tr} Kişilik Özellikleri</h1>
      </header>
      <section className="card page-stack">
        <p className="page-copy">{profile.traitSummary.tr}</p>
        <p className="page-copy">{profile.loveSummary.tr}</p>
        <p className="page-copy">{profile.careerSummary.tr}</p>
        <p className="tiny-copy">Not: Astroloji içerikleri yön gösterici olabilir; önemli kararları tek başına belirlememelidir.</p>
      </section>
      {/* Kişilik sayfası, burcun herkes için geçerli tarifini okutur; köprü
          oradan kişinin kendi haritasına geçiyor. Bu sayfalar aramadan giriş
          alıyor ama hiçbiri huniye bağlı değildi. */}
      <ReportCta signName={profile.names.tr} />
      <div className="inline-actions">
        <Link className="button--ghost" href={`/horoscope/daily/${safeSign}`}>Günlük yoruma geç</Link>
        <Link className="button--ghost" href={`/compatibility/${safeSign}`}>Uyum rehberini aç</Link>
      </div>
      <ToolLinks />

    </div>
  );
}
