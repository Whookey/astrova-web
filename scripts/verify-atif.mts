// Atif zincirinin sinanmasi.
//
// Bu zincir sessizce bozuluyor: kurabiye yazilmiyor ya da bozuk yaziliyor,
// siparis satirina yanlis kimlik geciyor ve ay sonunda "su video satis
// getiriyor" diye yanlis bir videoya yatirim yapiliyor. Hicbir yerde hata
// gorunmuyor cunku hicbir sey hata vermiyor -- yalnizca sayilar yanlis.
//
// Bu yuzden cozumleme, kodlama ve alan kurma saf fonksiyon olarak duruyor.
//
// Calistirmak icin:  npm run verify:atif

import assert from "node:assert/strict";
import test from "node:test";
import {
  atifAlanlari,
  bugun,
  coz,
  dokunusOku,
  kodla,
  type Dokunus,
} from "../lib/analytics/atif.ts";

function params(q: string) {
  return new URLSearchParams(q);
}

// ---------------------------------------------------------------------------
// Sorgu dizesinden okuma
// ---------------------------------------------------------------------------

test("Reels motorunun urettigi adres oldugu gibi okunuyor", () => {
  // Bu tam olarak kimlik.py'deki utm_ekle() ciktisinin sorgu kismi. Iki taraf
  // ayri depolarda ve ayri dillerde; birbirlerini ancak bu bicim uzerinden
  // taniyorlar, dolayisiyla sinanmasi gereken sey bicimin kendisi.
  const d = dokunusOku(
    params(
      "utm_source=instagram&utm_medium=reels&utm_campaign=astrova_reels" +
        "&utm_content=ig_20260901_s02&utm_term=burc_uyumu",
    ),
  );
  assert.ok(d);
  assert.equal(d.contentId, "ig_20260901_s02");
  assert.equal(d.source, "instagram");
  assert.equal(d.medium, "reels");
  assert.equal(d.campaign, "astrova_reels");
  assert.equal(d.term, "burc_uyumu");
});

test("kampanyasiz ziyaret null donuyor", () => {
  // Onemli: null olmazsa her sayfa gorunumu son dokunusu tazeler ve videoyla
  // gelen kisinin atfi, kendi ikinci tikinda silinirdi.
  assert.equal(dokunusOku(params("")), null);
  assert.equal(dokunusOku(params("gun=2026-09-01")), null);
  assert.equal(dokunusOku(params("utm_medium=reels")), null);
});

test("bicimi tutmayan icerik kimligi dusuruluyor, ziyaret dusmuyor", () => {
  // Kimlik kurabiyeden okunup siparis satirina yaziliyor: uydurulmus bir
  // etiket olcum tablosuna sahte satir acardi. Ama kaynak biliniyorsa ziyaret
  // yine de sayiliyor.
  for (const kotu of ["ig_2026_s02", "sahte", "ig_20260901_s2", "'; drop table"]) {
    const d = dokunusOku(params(`utm_source=instagram&utm_content=${encodeURIComponent(kotu)}`));
    assert.ok(d, `ziyaret dustu: ${kotu}`);
    assert.equal(d.contentId, null, `kotu kimlik gecti: ${kotu}`);
  }
});

test("etiketler tek bicime indiriliyor", () => {
  // "Instagram" ile "instagram" iki ayri satir olarak sayilirsa karsilastirma
  // sessizce bozulur.
  const d = dokunusOku(params("utm_source=Instagram&utm_campaign=Astrova%20Reels"));
  assert.ok(d);
  assert.equal(d.source, "instagram");
  assert.equal(d.campaign, "astrova-reels");
});

// ---------------------------------------------------------------------------
// Kurabiye gidis-donusu
// ---------------------------------------------------------------------------

test("kodlanan dokunus aynen geri okunuyor", () => {
  const d = dokunusOku(
    params("utm_source=instagram&utm_medium=reels&utm_content=ig_20260901_s02&utm_term=yukselen"),
  );
  assert.ok(d);
  assert.deepEqual(coz(kodla(d)), d);
});

test("bozuk kurabiye null donuyor", () => {
  // Eksik bir atif, uydurulmus bir atiftan ucuz: yanlis kimlik yanlis videoyu
  // kazanan ilan ettirir.
  for (const kotu of ["", "   ", "c=sahte", "rastgele-metin", null, undefined]) {
    assert.equal(coz(kotu), null, `bozuk deger gecti: ${String(kotu)}`);
  }
});

test("elle duzenlenmis kimlik kurabiyeden de dusuyor", () => {
  const d = coz("c=ig_9999_s01&s=instagram&m=reels&k=astrova_reels&g=2026-09-01");
  assert.ok(d);
  assert.equal(d.contentId, null);
  assert.equal(d.source, "instagram");
});

test("gecersiz gun bos kaliyor", () => {
  const d = coz("s=instagram&g=dun");
  assert.ok(d);
  assert.equal(d.gun, "");
});

test("gun UTC olarak yaziliyor", () => {
  // Sunucunun saat dilimi degistiginde ayni ziyaret iki ayri gune yazilmasin.
  assert.equal(bugun(new Date("2026-09-01T23:30:00Z")), "2026-09-01");
  assert.equal(bugun(new Date("2026-09-01T00:10:00Z")), "2026-09-01");
});

// ---------------------------------------------------------------------------
// Siparis satirina yazilan alanlar
// ---------------------------------------------------------------------------

const ILK: Dokunus = {
  contentId: "ig_20260801_s01",
  source: "instagram",
  medium: "reels",
  campaign: "astrova_reels",
  term: "yukselen",
  gun: "2026-08-01",
};

const SON: Dokunus = {
  contentId: "ig_20260901_s02",
  source: "instagram",
  medium: "reels",
  campaign: "astrova_reels",
  term: "burc_uyumu",
  gun: "2026-09-01",
};

test("iki dokunus ayri sutunlarda duruyor", () => {
  // Tek alan tutulsaydi hangisi secilirse digeri kaybolurdu: tanitan videoyu
  // yalnizca ilk dokunus, karar anini yalnizca son dokunus biliyor.
  const alanlar = atifAlanlari(ILK, SON);
  assert.ok(alanlar);
  assert.equal(alanlar.content_id, "ig_20260901_s02");
  assert.equal(alanlar.utm_term, "burc_uyumu");
  assert.equal(alanlar.ilk_content_id, "ig_20260801_s01");
  assert.equal(alanlar.ilk_gun, "2026-08-01");
});

test("tek dokunusta ilk ayni zamanda son sayiliyor", () => {
  // Kisi videoyla gelip ayni oturumda satin aldiginda son kurabiye ile ilk
  // kurabiye ayni; son sutunu bos birakmak o satisi atifsiz gosterirdi.
  const alanlar = atifAlanlari(ILK, null);
  assert.ok(alanlar);
  assert.equal(alanlar.content_id, "ig_20260801_s01");
  assert.equal(alanlar.ilk_content_id, "ig_20260801_s01");
});

test("hic dokunus yoksa null donuyor", () => {
  // "Bilinmiyor" ile "dogrudan geldi" farkli iki cevap; ikisini karistirmak
  // videolarin payini oldugundan buyuk gosterir.
  assert.equal(atifAlanlari(null, null), null);
});

test("bos term null yaziliyor, bos dize degil", () => {
  // Bos dize ile NULL ayni sey degil: gruplama sorgusu '' degerini kendi
  // basina bir kategori sayardi.
  const alanlar = atifAlanlari(null, { ...SON, term: "" });
  assert.ok(alanlar);
  assert.equal(alanlar.utm_term, null);
});
