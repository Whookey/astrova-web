// Push bildirim hattinin sinanmasi.
//
// Bu hattin bozulma bicimi sessiz: bildirim gitmiyor ve kimse bunu gormuyor.
// Kullanici "bildirim gelmiyor" diyor, log'da bir hata yok, cunku hicbir sey
// hata vermiyor -- yanlis saat hesaplandi, jeton bicimi reddedildi ya da metin
// bos cikti. Uc parcanin da saf fonksiyon olarak yazilmasinin sebebi bu:
// sinanabilir olmalari.
//
// Calistirmak icin:  npm run verify:push

import assert from "node:assert/strict";
import test from "node:test";
import { isDeadToken, isExpoPushToken } from "../lib/push/expo.ts";
import { gunlukSaatiGeldiMi, sessizMi, yerelGun, yerelSaat } from "../lib/push/quiet-hours.ts";
import { buildMessage, type NotificationRow } from "../lib/push/messages.ts";

// ---------------------------------------------------------------------------
// Jeton bicimi
// ---------------------------------------------------------------------------

test("gecerli Expo jetonlari kabul ediliyor", () => {
  assert.equal(isExpoPushToken("ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]"), true);
  assert.equal(isExpoPushToken("ExpoPushToken[abc123]"), true);
});

test("gecersiz jetonlar reddediliyor", () => {
  // Bu kontrol olmasa tabloya asla teslim edilemeyecek satirlar birikirdi ve
  // her gonderim turu onlari Expo'ya tasirdi.
  for (const kotu of [
    "",
    "   ",
    "abc",
    "ExponentPushToken[]",
    "fcm-token-degil",
    null,
    undefined,
    12345,
    "ExponentPushToken[" + "x".repeat(300) + "]",
  ]) {
    assert.equal(isExpoPushToken(kotu), false, "gecersiz jeton kabul edildi: " + String(kotu));
  }
});

test("yalnizca kalici hatalar jetonu olduruyor", () => {
  // Gecici bir hatada jetonu kapatmak, bir Expo kesintisinde butun
  // kullanicilarin bildirimlerini kalici olarak kesmek demek olurdu.
  assert.equal(isDeadToken("DeviceNotRegistered"), true);
  assert.equal(isDeadToken("InvalidCredentials"), true);
  for (const gecici of ["TimeoutError", "http_503", "MessageTooBig", "MessageRateExceeded", undefined]) {
    assert.equal(isDeadToken(gecici), false, "gecici hata jetonu oldurdu: " + String(gecici));
  }
});

// ---------------------------------------------------------------------------
// Sessiz saatler
// ---------------------------------------------------------------------------

test("gece yarisini asan aralik dogru calisiyor", () => {
  // En cok kullanilan aralik bu (23:00-08:00) ve tek bir
  // "saat >= from && saat < to" ifadesi bunu hic yakalamiyordu.
  const from = 23;
  const to = 8;
  for (const saat of [23, 0, 3, 7]) {
    assert.equal(sessizMi(saat, from, to), true, saat + " sessiz olmaliydi");
  }
  for (const saat of [8, 12, 18, 22]) {
    assert.equal(sessizMi(saat, from, to), false, saat + " sessiz olmamaliydi");
  }
});

test("gun icinde kalan aralik dogru calisiyor", () => {
  assert.equal(sessizMi(14, 13, 17), true);
  assert.equal(sessizMi(13, 13, 17), true, "baslangic saati dahil");
  assert.equal(sessizMi(17, 13, 17), false, "bitis saati haric");
  assert.equal(sessizMi(9, 13, 17), false);
});

test("from === to sessiz saat yok demek", () => {
  for (let saat = 0; saat < 24; saat += 1) {
    assert.equal(sessizMi(saat, 0, 0), false, saat + " icin sessiz cikti");
    assert.equal(sessizMi(saat, 9, 9), false, saat + " icin sessiz cikti");
  }
});

test("yerel saat, kisinin saat dilimine gore hesaplaniyor", () => {
  // 2026-06-15T21:30:00Z: Istanbul UTC+3 -> 00:30 (ertesi gun),
  // Londra UTC+1 (yaz saati) -> 22:30, New York UTC-4 -> 17:30.
  const an = new Date("2026-06-15T21:30:00Z");
  assert.equal(yerelSaat(an, "Europe/Istanbul"), 0);
  assert.equal(yerelSaat(an, "Europe/London"), 22);
  assert.equal(yerelSaat(an, "America/New_York"), 17);
});

test("bozuk saat dilimi isi durdurmuyor", () => {
  // Veritabanindaki degeri dogrulayan bir sey yok. Elle duzenlenmis tek bir
  // satir, butun gonderim isini istisna ile durdurabilirdi.
  const an = new Date("2026-06-15T21:30:00Z");
  assert.equal(yerelSaat(an, "Mars/Olympus"), 0, "yedek saat dilimine dusmedi");
  assert.equal(yerelSaat(an, ""), 0);
});

test("Istanbul'da varsayilan sessiz aralik gece calisiyor", () => {
  // Uctan uca: gece 02:00 (Istanbul) bir bildirim bastirilmali,
  // ogleden sonra bastirilmamali.
  const gece = new Date("2026-01-10T23:00:00Z"); // Istanbul 02:00
  const gunduz = new Date("2026-01-10T12:00:00Z"); // Istanbul 15:00
  assert.equal(sessizMi(yerelSaat(gece, "Europe/Istanbul"), 23, 8), true);
  assert.equal(sessizMi(yerelSaat(gunduz, "Europe/Istanbul"), 23, 8), false);
});

// ---------------------------------------------------------------------------
// Bildirim metinleri
// ---------------------------------------------------------------------------

function satir(over: Partial<NotificationRow> = {}): NotificationRow {
  return {
    id: "n1",
    user_id: "u1",
    kind: "like",
    actor_id: "a1",
    target_type: "post",
    target_id: "p1",
    body: null,
    created_at: "2026-06-15T10:00:00Z",
    ...over,
  };
}

test("her bildirim turu bos olmayan bir metin uretiyor", () => {
  // Bos bir govde, kilit ekraninda bosluk demek: bildirim gorunuyor ama
  // hicbir sey soylemiyor.
  const turler = [
    "like", "like_comment", "comment", "follow", "friend_request",
    "friend_accept", "message", "message_request", "mention", "repost",
    "room_activity", "room_post", "daily_horoscope", "badge_award",
    "system", "announcement", "hic_bilinmeyen_tur",
  ];
  for (const kind of turler) {
    const mesaj = buildMessage(satir({ kind }), "Ayşe Yılmaz", "ayse");
    assert.ok(mesaj.title.trim().length > 0, kind + " icin baslik bos");
    assert.ok(mesaj.body.trim().length > 0, kind + " icin govde bos");
    assert.ok(mesaj.url.startsWith("/"), kind + " icin gecersiz yol: " + mesaj.url);
  }
});

test("kisi bildirimlerinde baslik aktorun adi", () => {
  const mesaj = buildMessage(satir({ kind: "comment" }), "Ayşe Yılmaz", "ayse");
  assert.equal(mesaj.title, "Ayşe Yılmaz");
  assert.equal(mesaj.body, "gönderine yorum yaptı");
});

test("aktor bulunamadiginda bildirim yine de gonderiliyor", () => {
  // Silinmis bir hesap yuzunden bildirimi hic gondermemek, bildirimi
  // bekleyen kisinin bir seyi kacirmasi demek.
  const mesaj = buildMessage(satir({ kind: "like" }), null, null);
  assert.equal(mesaj.title, "Biri");
  assert.ok(mesaj.body.length > 0);
});

test("gonderi bildirimi gonderiye, mesaj bildirimi mesajlara goturuyor", () => {
  assert.equal(
    buildMessage(satir({ kind: "comment", target_type: "post", target_id: "p9" }), "A", "a").url,
    "/post/p9",
  );
  assert.equal(
    buildMessage(satir({ kind: "message", target_type: null, target_id: null }), "A", "a").url,
    "/(tabs)/mesajlar",
  );
  assert.equal(
    buildMessage(satir({ kind: "follow", target_type: null, target_id: null }), "A", "ayse").url,
    "/u/ayse",
  );
});

test("gunluk yorum bildirimi kendi metnini kullaniyor", () => {
  const mesaj = buildMessage(
    satir({ kind: "daily_horoscope", actor_id: null, target_type: null, target_id: null,
            body: "Bugün Ay Boğa'da; acele etme." }),
    null,
    null,
  );
  assert.equal(mesaj.title, "Bugünün yorumu hazır");
  assert.equal(mesaj.body, "Bugün Ay Boğa'da; acele etme.");
  assert.equal(mesaj.url, "/burcum");
});

test("bos govdeli sistem bildirimi yedek metne dusuyor", () => {
  const mesaj = buildMessage(
    satir({ kind: "system", actor_id: null, target_type: null, target_id: null, body: "   " }),
    null,
    null,
  );
  assert.ok(mesaj.body.trim().length > 0, "bos govde kilit ekraninda bosluk demek");
});

// ---------------------------------------------------------------------------
// Gunluk bildirimin gunu
// ---------------------------------------------------------------------------

test("gunluk bildirimin gunu kisinin kendi saat diliminde", () => {
  // Gunde bir kez kurali buna dayaniyor. Sunucunun UTC gunu kullanilsaydi,
  // saat dilimi UTC'nin onunde olan biri icin yerel sabah hala dunun UTC
  // gunune yazilirdi: ayni kisi bir sabah iki bildirim alirdi.
  const an = new Date("2026-09-01T22:30:00Z");
  assert.equal(yerelGun(an, "Europe/Istanbul"), "2026-09-02", "Istanbul'da ertesi gun");
  assert.equal(yerelGun(an, "Europe/London"), "2026-09-01");
  assert.equal(yerelGun(an, "America/New_York"), "2026-09-01");
});

test("gunun diger ucunda da dogru", () => {
  const an = new Date("2026-09-01T02:30:00Z");
  assert.equal(yerelGun(an, "Europe/Istanbul"), "2026-09-01");
  assert.equal(yerelGun(an, "America/New_York"), "2026-08-31", "New York'ta hala onceki gun");
});

test("bilinmeyen saat dilimi yedege dusuyor", () => {
  // Dogrulanmamis bir alan: elle duzenlenmis tek bir satir butun isi
  // durdurmamali.
  const an = new Date("2026-09-01T22:30:00Z");
  assert.equal(yerelGun(an, "Mars/Olympus"), "2026-09-02");
  assert.equal(yerelGun(an, ""), "2026-09-02");
});

test("gunluk saat karsilastirmasi saatin tamamini kapsiyor", () => {
  // Is bes dakikada bir donuyor; tek bir dakikaya bakilsaydi bir dagitim
  // gecikmesi o gunun bildirimini tumden dusururdu.
  assert.equal(gunlukSaatiGeldiMi(9, 9), true);
  assert.equal(gunlukSaatiGeldiMi(8, 9), false);
  assert.equal(gunlukSaatiGeldiMi(10, 9), false);
});
