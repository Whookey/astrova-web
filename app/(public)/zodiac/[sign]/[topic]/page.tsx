import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { ToolLinks } from "@/components/public/tool-links";
import { ReportCta } from "@/components/public/report-cta";
import { getZodiacProfile } from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type Topic = "love" | "career" | "money";
const topics: Topic[] = ["love", "career", "money"];
const topicLabels: Record<Topic, string> = { love: "Aşk", career: "Kariyer", money: "Para" };

type PageProps = { params: Promise<{ sign: string; topic: string }> };

// Listedeki parametreler burcun/konunun tamami; disinda kalan bir deger
// gecerli bir sayfa degil. dynamicParams acikken Next bunlari istek aninda
// uretmeye calisiyordu: sayfa notFound() cagirsa bile yanit 200 donuyor ve
// arama motoru bunu "soft 404" olarak sayiyordu. Kapali olunca Next listede
// olmayan her parametreye render'a hic girmeden gercek 404 veriyor.
export const dynamicParams = false;

export async function generateStaticParams() {
  return zodiacSigns.flatMap((sign) => topics.map((topic) => ({ sign, topic })));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign, topic } = await params;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const safeTopic = topics.includes(topic as Topic) ? (topic as Topic) : null;
  if (!safeTopic) return {};
  const profile = getZodiacProfile(safeSign);
  return withPublicMetadata({
    pathname: `/zodiac/${safeSign}/${safeTopic}`,
    title: `${profile.names.tr} ${topicLabels[safeTopic]} Rehberi`,
    description: safeTopic === "love" ? profile.loveSummary.tr : safeTopic === "career" ? profile.careerSummary.tr : profile.moneySummary.tr,
  });
}

export default async function ZodiacTopicPage({ params }: PageProps) {
  const { sign, topic } = await params;
  if (!zodiacSigns.includes(sign as ZodiacSign)) notFound();
  const safeTopic = topics.includes(topic as Topic) ? (topic as Topic) : null;
  if (!safeTopic) notFound();
  const safeSign = sign as ZodiacSign;
  const profile = getZodiacProfile(safeSign);
  const label = topicLabels[safeTopic];
  const body = safeTopic === "love" ? profile.loveSummary.tr : safeTopic === "career" ? profile.careerSummary.tr : profile.moneySummary.tr;

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Burçlar", href: "/zodiac" },
          { label: profile.names.tr, href: `/zodiac/${safeSign}` },
          { label, href: `/zodiac/${safeSign}/${safeTopic}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">{profile.names.tr} {label} Rehberi</h1>
        <p className="page-copy">{body}</p>
      </article>
      {/* Aşk/kariyer/para rehberleri güneş burcuna göre yazılmış genel
          metinler. Aynı soruyu kendi haritasında soran ziyaretçi için köprü
          burada duruyor; 36 sayfa huniye bu satırla bağlanıyor. */}
      <ReportCta signName={profile.names.tr} />
      <div className="inline-actions">
        {topics.map((item) => (
          <Link key={item} className="button--ghost" href={`/zodiac/${safeSign}/${item}`}>
            {topicLabels[item]}
          </Link>
        ))}
      </div>
      <ToolLinks />

    </div>
  );
}
