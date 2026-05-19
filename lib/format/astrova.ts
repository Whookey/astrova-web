import type { AstroNotification, AstroPost, AstroProfile, ZodiacSign } from "@/lib/domain/astrova";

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
  if (!sign) return "Bilinmiyor";
  return zodiacLabels[sign as ZodiacSign] ?? sign.replace(/_/g, " ");
}

export function formatPostKind(kind: AstroPost["kind"]) {
  if (kind === "image") return "Fotoğraflı paylaşım";
  if (kind === "text") return "Paylaşım";
  return "Topluluk paylaşımı";
}

export function formatNotificationKind(kind: AstroNotification["kind"]) {
  switch (kind) {
    case "like":
    case "post_like":
      return "Beğeni";
    case "comment":
    case "post_comment":
      return "Yorum";
    case "reply":
      return "Yanıt";
    case "follow":
    case "friend_request":
    case "friend_accept":
      return "Arkadaşlık";
    case "analysis_ready":
      return "Analiz";
    case "mention":
      return "Bahsetme";
    case "badge":
      return "Rozet";
    case "level_up":
      return "Seviye";
    case "challenge":
      return "Düello";
    case "challenge_result":
      return "Sonuç";
    case "message_request":
      return "Mesaj İsteği";
    default:
      return "Bildirim";
  }
}

export function formatNotificationBody(notification: AstroNotification) {
  const actor = notification.actor?.display_name ?? "Bir kullanıcı";
  const customBody = notification.body?.trim();

  switch (notification.kind) {
    case "like":
    case "post_like":
      return customBody || `${actor} paylaşımını beğendi.`;
    case "comment":
    case "post_comment":
      return customBody || `${actor} paylaşımına yorum yaptı.`;
    case "reply":
      return customBody || `${actor} yorumuna yanıt verdi.`;
    case "follow":
    case "friend_request":
      return customBody || `${actor} sana arkadaşlık isteği gönderdi.`;
    case "friend_accept":
      return customBody || `${actor} arkadaşlık isteğini kabul etti.`;
    case "analysis_ready":
      return customBody || "Detaylı analizin hazır.";
    case "mention":
      return customBody || `${actor} senden bir paylaşımda bahsetti.`;
    case "badge":
      return customBody || "Yeni bir rozet kazandın.";
    case "level_up":
      return customBody || "Yıldız seviyen yükseldi.";
    case "challenge":
      return customBody || "Yeni bir düello çağrın var.";
    case "challenge_result":
      return customBody || "Düello sonucu geldi.";
    case "message_request":
      return customBody || `${actor} sana mesaj isteği gönderdi.`;
    default:
      return customBody || "Yeni bir bildirim var.";
  }
}

export function profileInitials(profile: Pick<AstroProfile, "display_name">) {
  return profile.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("tr-TR"))
    .join("");
}
