import type {
  AstroNotification,
  AstroPost,
  AstroProfile,
  ZodiacSign,
} from "@/lib/domain/astrova";

const zodiacLabels: Record<ZodiacSign, string> = {
  aries: "Koç",
  taurus: "Boğa",
  gemini: "İkizler",
  cancer: "Yengeç",
  leo: "Aslan",
  virgo: "Başak",
  libra: "Terazi",
  scorpio: "Akrep",
  sagittarius: "Yay",
  capricorn: "Oğlak",
  aquarius: "Kova",
  pisces: "Balık",
};

export function formatZodiacSign(sign: string | null | undefined) {
  if (!sign) {
    return "Bilinmiyor";
  }

  return zodiacLabels[sign as ZodiacSign] ?? sign.replace(/_/g, " ");
}

export function formatPostKind(kind: AstroPost["kind"]) {
  if (kind === "image") {
    return "Görselli gönderi";
  }

  if (kind === "text") {
    return "Gönderi";
  }

  return "Topluluk gönderisi";
}

export function formatNotificationKind(kind: AstroNotification["kind"]) {
  switch (kind) {
    case "like":
      return "Beğeni";
    case "comment":
      return "Yorum";
    case "reply":
      return "Yanıt";
    case "follow":
      return "Arkadaşlık";
    case "badge":
      return "Rozet";
    case "level_up":
      return "Seviye";
    case "challenge":
      return "Meydan";
    case "challenge_result":
      return "Sonuç";
    default:
      return "Bildirim";
  }
}

export function formatNotificationBody(notification: AstroNotification) {
  const actor = notification.actor?.display_name ?? "Bir kullanıcı";
  const customBody = notification.body?.trim();

  switch (notification.kind) {
    case "like":
      return customBody || `${actor} gönderini beğendi.`;
    case "comment":
      return customBody || `${actor} gönderine yorum yaptı.`;
    case "reply":
      return customBody || `${actor} yorumuna yanıt verdi.`;
    case "follow":
      return customBody || `${actor} sana arkadaşlık isteği gönderdi.`;
    case "badge":
      return customBody || "Yeni bir rozet kazandın.";
    case "level_up":
      return customBody || "Yıldız seviyen yükseldi.";
    case "challenge":
    case "challenge_result":
      return customBody || "Meydan hareketin güncellendi.";
    default:
      return customBody || "Yeni bir bildirim var.";
  }
}

export function profileInitials(profile: Pick<AstroProfile, "display_name">) {
  return profile.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
