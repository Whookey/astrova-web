import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import {
  getLocalizedSignName,
  getZodiacProfile,
  supportedLocales,
  type PublicLocale,
} from "@/lib/content/public-content";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { withPublicMetadata } from "@/lib/seo/public-seo";

type Topic = "love" | "career" | "money";
const topics: Topic[] = ["love", "career", "money"];

type PageProps = {
  params: Promise<{ locale: string; sign: string; topic: string }>;
};

export async function generateStaticParams() {
  return supportedLocales.flatMap((locale) =>
    zodiacSigns.flatMap((sign) => topics.map((topic) => ({ locale, sign, topic }))),
  );
}

function topicLabel(locale: PublicLocale, topic: Topic) {
  const labels = {
    tr: {
      love: "Aşk",
      career: "Kariyer",
      money: "Para",
    },
    en: {
      love: "Love",
      career: "Career",
      money: "Money",
    },
  } as const;
  return labels[locale][topic];
}

function topicBody(locale: PublicLocale, sign: ZodiacSign, topic: Topic) {
  const profile = getZodiacProfile(sign);
  if (topic === "love") {
    return profile.loveSummary[locale];
  }
  if (topic === "career") {
    return profile.careerSummary[locale];
  }
  return profile.moneySummary[locale];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, sign, topic } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const safeTopic = topics.includes(topic as Topic) ? (topic as Topic) : null;
  if (!safeTopic) {
    return {};
  }
  const signName = getLocalizedSignName(safeSign, safeLocale);
  const label = topicLabel(safeLocale, safeTopic);

  return withPublicMetadata({
    locale: safeLocale,
    pathnameAfterLocale: `/zodiac/${safeSign}/${safeTopic}`,
    title: safeLocale === "tr" ? `${signName} ${label} Rehberi` : `${signName} ${label} Guide`,
    description: topicBody(safeLocale, safeSign, safeTopic),
  });
}

function text(locale: PublicLocale, tr: string, en: string) {
  return locale === "tr" ? tr : en;
}

export default async function ZodiacTopicPage({ params }: PageProps) {
  const { locale, sign, topic } = await params;
  const safeLocale = (supportedLocales.includes(locale as PublicLocale) ? locale : "tr") as PublicLocale;
  const safeSign = (zodiacSigns.includes(sign as ZodiacSign) ? sign : "leo") as ZodiacSign;
  const safeTopic = topics.includes(topic as Topic) ? (topic as Topic) : null;
  if (!safeTopic) {
    notFound();
  }

  const signName = getLocalizedSignName(safeSign, safeLocale);
  const label = topicLabel(safeLocale, safeTopic);
  const body = topicBody(safeLocale, safeSign, safeTopic);

  return (
    <div className="page-stack">
      <PublicBreadcrumbs
        crumbs={[
          { label: text(safeLocale, "Ana Sayfa", "Home"), href: `/${safeLocale}` },
          { label: text(safeLocale, "Burçlar", "Zodiac"), href: `/${safeLocale}/zodiac` },
          { label: signName, href: `/${safeLocale}/zodiac/${safeSign}` },
          { label, href: `/${safeLocale}/zodiac/${safeSign}/${safeTopic}` },
        ]}
      />
      <article className="card page-stack">
        <h1 className="page-title">
          {text(safeLocale, `${signName} ${label} Rehberi`, `${signName} ${label} Guide`)}
        </h1>
        <p className="page-copy">{body}</p>
      </article>
      <div className="inline-actions">
        {topics.map((item) => (
          <Link key={item} className="button--ghost" href={`/${safeLocale}/zodiac/${safeSign}/${item}`}>
            {topicLabel(safeLocale, item)}
          </Link>
        ))}
      </div>
    </div>
  );
}

