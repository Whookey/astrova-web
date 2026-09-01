// Ucretsiz hesaplayicidan dogum haritasina giden koprunun sinanmasi.
//
// Bu kopru sessizce bozulur. Yukselen burc hesaplayicisi tarih, saat ve sehri
// adrese yaziyor; dogum haritasi formu onlari geri okuyup haritayi
// kendiliginde ciziyor. Bir taraftaki alan adi degisirse hicbir yer hata
// vermez: form bos acilir, ziyaretci uc alani bastan doldurur ve kimse bunu
// fark etmez -- yalnizca donusum duser.
//
// Ikinci sinanan sey guvenlik degil ama ona komsu: okunan degerler adres
// cubugundan, yani kullanicinin yazabildigi bir yerden geliyor. Sehir
// yalnizca listedeki 81 ilden biri olabilir; olmayan bir sehir adi
// findCity uzerinden sessizce Istanbul'a dusmemeli, hic yazilmamali.
//
// Calistirmak icin:  npm run verify:kopru

import assert from "node:assert/strict";
import test from "node:test";
import { girdiOku, haritaBaglantisi } from "../lib/astrology/harita-baglantisi.ts";

function oku(q: string) {
  return girdiOku(new URLSearchParams(q));
}

test("uc alan da tamsa baglanti kurulur ve karsi tarafta tam okunur", () => {
  const url = haritaBaglantisi({
    birthDate: "1990-06-15",
    birthTime: "14:30",
    cityName: "Ankara",
  });

  assert.ok(url.startsWith("/dogum-haritasi?"), url);
  assert.ok(url.endsWith("#harita-formu"), url);

  const girdi = oku(url.split("?")[1].split("#")[0]);
  assert.deepEqual(girdi, {
    birthDate: "1990-06-15",
    birthTime: "14:30",
    cityName: "Ankara",
    tam: true,
  });
});

test("gunes burcu hesaplayicisi yalnizca tarih tasir; harita kendiliginden cizilmez", () => {
  const url = haritaBaglantisi({ birthDate: "1990-06-15", birthTime: "", cityName: "" });
  const girdi = oku(url.split("?")[1].split("#")[0]);

  assert.equal(girdi?.birthDate, "1990-06-15");
  assert.equal(girdi?.birthTime, "");
  // Sehir gelmediginde varsayilan doluyor ama `tam` yanlis: ziyaretci saatini
  // ve sehrini kendi secmeden harita hesaplanmamali.
  assert.equal(girdi?.tam, false);
});

test("listede olmayan sehir yazilmaz", () => {
  const url = haritaBaglantisi({
    birthDate: "1990-06-15",
    birthTime: "14:30",
    cityName: "Berlin",
  });
  assert.ok(!url.includes("sehir="), url);

  const girdi = oku("tarih=1990-06-15&saat=14:30&sehir=Berlin");
  assert.equal(girdi?.cityName, "İstanbul");
  assert.equal(girdi?.tam, false);
});

test("bozuk bicimler yok sayilir, hata uretmez", () => {
  assert.equal(oku("tarih=15.06.1990&saat=25:99&sehir=<script>"), null);
  assert.equal(oku(""), null);
  assert.equal(oku("utm_source=instagram"), null);

  const yarim = oku("tarih=1990-06-15&saat=abc");
  assert.equal(yarim?.birthDate, "1990-06-15");
  assert.equal(yarim?.birthTime, "");
  assert.equal(yarim?.tam, false);
});

test("saat sinir degerleri: 00:00 gecerli, 24:00 degil", () => {
  assert.equal(oku("tarih=1990-06-15&saat=00:00&sehir=Ankara")?.tam, true);
  assert.equal(oku("tarih=1990-06-15&saat=24:00&sehir=Ankara")?.tam, false);
  assert.equal(oku("tarih=1990-06-15&saat=23:59&sehir=Ankara")?.tam, true);
});

test("Turkce karakterli sehir adi bozulmadan gider ve geri gelir", () => {
  const url = haritaBaglantisi({
    birthDate: "1988-03-02",
    birthTime: "09:05",
    cityName: "Şanlıurfa",
  });
  const girdi = oku(url.split("?")[1].split("#")[0]);
  assert.equal(girdi?.cityName, "Şanlıurfa");
  assert.equal(girdi?.tam, true);
});

test("hicbir alan gecerli degilse baglanti sade kalir", () => {
  assert.equal(
    haritaBaglantisi({ birthDate: "", birthTime: "", cityName: "" }),
    "/dogum-haritasi",
  );
});
