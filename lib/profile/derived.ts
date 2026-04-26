import type { AstroProfileDetails, BadgePreview } from "@/lib/domain/astrova";

const starPointsPerLevel = 500;

const badgeCatalog: Record<string, BadgePreview> = {
  first_win: {
    id: "first_win",
    title: "İlk Zafer",
    description: "En az bir bölüm tamamladı.",
  },
  score_hunter: {
    id: "score_hunter",
    title: "Yıldız Avcısı",
    description: "Toplamda en az 6 yıldıza ulaştı.",
  },
  cosmic_player: {
    id: "cosmic_player",
    title: "Kozmik Oyuncu",
    description: "30.000 üzeri skora ulaştı.",
  },
  first_comment: {
    id: "first_comment",
    title: "Topluluk Kıvılcımı",
    description: "En az bir topluluk etkileşimi yaptı.",
  },
  streak_keeper: {
    id: "streak_keeper",
    title: "Seri Koruyucu",
    description: "3 günlük giriş serisine ulaştı.",
  },
  duel_caller: {
    id: "duel_caller",
    title: "Meydan Okuyan",
    description: "En az 3 arkadaş meydan okuması oluşturdu.",
  },
};

export function starLevelForPoints(totalStarPoints: number) {
  const safePoints = totalStarPoints < 0 ? 0 : totalStarPoints;
  return Math.floor(safePoints / starPointsPerLevel) + 1;
}

export function showcasedBadgeIdFromUnlocks(unlocks: string[] | undefined) {
  const items = unlocks ?? [];
  for (const token of items) {
    if (token.startsWith("showcase_badge:")) {
      return token.slice("showcase_badge:".length).trim() || null;
    }
  }
  return null;
}

export function deriveBadgePreview(input: {
  totalStars: number | null;
  completedLevels: number | null;
  highScore: number | null;
  dailyStreak: number;
  communityInteractionCount: number;
  createdChallengeCount: number | null;
}) {
  const badges: BadgePreview[] = [];

  if ((input.completedLevels ?? 0) >= 1) {
    badges.push(badgeCatalog.first_win);
  }
  if ((input.totalStars ?? 0) >= 6) {
    badges.push(badgeCatalog.score_hunter);
  }
  if ((input.highScore ?? 0) >= 30000) {
    badges.push(badgeCatalog.cosmic_player);
  }
  if (input.communityInteractionCount >= 1) {
    badges.push(badgeCatalog.first_comment);
  }
  if (input.dailyStreak >= 3) {
    badges.push(badgeCatalog.streak_keeper);
  }
  if ((input.createdChallengeCount ?? 0) >= 3) {
    badges.push(badgeCatalog.duel_caller);
  }

  return badges;
}

export function formatProfileDetails(args: {
  profile: AstroProfileDetails;
}) {
  const nextUsernameChangeAt = args.profile.username_updated_at
    ? new Date(
        new Date(args.profile.username_updated_at).getTime() +
          14 * 24 * 60 * 60 * 1000,
      )
    : null;

  return {
    ...args.profile,
    created_at_label: args.profile.created_at
      ? new Date(args.profile.created_at).toLocaleDateString("tr-TR", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Bilinmiyor",
    can_change_username:
      !nextUsernameChangeAt || new Date() >= nextUsernameChangeAt,
    next_username_change_at_label: nextUsernameChangeAt
      ? nextUsernameChangeAt.toLocaleDateString("tr-TR", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null,
  };
}
