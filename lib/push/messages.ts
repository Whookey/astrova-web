// Bildirim metinleri.
//
// Uygulama ici listede satir "Ayse gonderini begendi" diye okunuyor cunku
// avatar ve zaman yaninda duruyor. Push'ta o baglam yok: kilit ekraninda tek
// basina bir satir var ve kisi uygulamayi acip acmayacagina ona bakarak karar
// veriyor.
//
// Bu yuzden baslik "kim" ve govde "ne" oluyor; ikisi de eylemi tekrar
// etmiyor. "Astrova" diye jenerik bir baslik atmak, bildirimlerin hepsini
// birbirinin ayni yapiyor ve hicbirinin acilmamasina yol aciyor.

export type NotificationRow = {
  id: string;
  user_id: string;
  kind: string;
  actor_id: string | null;
  target_type: string | null;
  target_id: string | null;
  body: string | null;
  created_at: string;
};

const GOVDE: Record<string, string> = {
  like: "gönderini beğendi",
  like_comment: "yorumunu beğendi",
  comment: "gönderine yorum yaptı",
  follow: "seni takip etmeye başladı",
  friend_request: "sana arkadaşlık isteği gönderdi",
  friend_accept: "arkadaşlık isteğini kabul etti",
  message: "sana mesaj gönderdi",
  message_request: "sana mesaj isteği gönderdi",
  mention: "bir gönderide senden bahsetti",
  repost: "gönderini paylaştı",
  room_activity: "burç odanda yeni bir gönderi var",
  room_post: "burç odanda yeni bir gönderi var",
};

/** Uygulama acildiginda gidilecek yol. */
function derinBaglanti(row: NotificationRow, actorUsername: string | null): string {
  if (row.target_type === "post" && row.target_id) return `/post/${row.target_id}`;
  if (row.kind === "message" || row.kind === "message_request") return "/(tabs)/mesajlar";
  if (row.kind === "daily_horoscope") return "/burcum";
  if (actorUsername) return `/u/${actorUsername}`;
  return "/(tabs)/bildirimler";
}

export type BuiltMessage = { title: string; body: string; url: string };

/**
 * Bir bildirim satirindan push metni uretir.
 *
 * Aktoru olmayan turler (rozet, sistem, gunluk yorum) kendi basligini
 * tasiyor. Aktoru olan ama profili bulunamayan bir satir icin "Biri" deniyor:
 * silinmis bir hesap yuzunden bildirimi hic gondermemek, bildirimi bekleyen
 * kisinin bir seyi kacirmasi demek.
 */
export function buildMessage(
  row: NotificationRow,
  actorName: string | null,
  actorUsername: string | null,
): BuiltMessage {
  const url = derinBaglanti(row, actorUsername);

  if (row.kind === "daily_horoscope") {
    return {
      title: "Bugünün yorumu hazır",
      body: row.body?.trim() || "Burcunun bugünkü yorumuna göz at.",
      url,
    };
  }

  if (row.kind === "badge_award") {
    return {
      title: "Yeni rozet ✦",
      body: row.body?.trim() || "Yeni bir rozet kazandın.",
      url,
    };
  }

  if (row.kind === "system" || row.kind === "announcement") {
    return {
      title: "Astrova",
      body: row.body?.trim() || "Yeni bir duyuru var.",
      url,
    };
  }

  const govde = GOVDE[row.kind];
  if (!govde) {
    // Tanimadigimiz bir tur. Sessizce dusurmek yerine elimizdeki metni
    // gondermek daha dogru: eksik bir bildirim, jenerik bir bildirimden
    // daha pahali.
    return {
      title: "Astrova",
      body: row.body?.trim() || "Yeni bir bildirimin var.",
      url,
    };
  }

  if (row.kind === "room_activity" || row.kind === "room_post") {
    return { title: "Burç odan", body: govde, url };
  }

  const ad = actorName?.trim() || "Biri";
  return { title: ad, body: govde, url };
}
