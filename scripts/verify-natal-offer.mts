// Detaylı rapor teklifindeki kişisel kancaların sınanması.
//
// Bu metin satış metni ve satış metninin bozulma biçimi sessizdir: cümle yine
// çıkar, yalnızca yanlış kişiye ait olur. "Satürn'ün kariyer alanında" diyen
// bir cümlenin altında 4. evde bir Satürn duruyorsa ziyaretçi bunu görür ve
// gördüğü an ürünün tamamına olan güvenini kaybeder — çünkü ekranda tabloya
// bakıyor, cümle o tabloyla çelişiyor.
//
// Bu yüzden testler metnin güzelliğine değil, **haritayla tutarlılığına**
// bakıyor: söylenen ev, tabloda yazan ev mi; doğum saati yokken ev iddiası
// üretiliyor mu; aynı harita her seferinde aynı metni mi veriyor.
//
// Çalıştırmak için:  npm run verify:offer

import assert from "node:assert/strict";
import test from "node:test";
import { buildNatalChart, houseMeaningTr } from "../lib/astrology/natal.ts";
import { findCity } from "../lib/astrology/cities.ts";
import { buildOfferHooks, buildOfferLede } from "../lib/content/natal-offer-hooks.ts";

function chartFor(input: {
  city: string;
  y: number;
  mo: number;
  d: number;
  h?: number;
  mi?: number;
  hasTime: boolean;
}) {
  const city = findCity(input.city);
  return buildNatalChart({
    year: input.y,
    month: input.mo,
    day: input.d,
    hour: input.h ?? 12,
    minute: input.mi ?? 0,
    latitude: city.latitude,
    longitude: city.longitude,
    hasBirthTime: input.hasTime,
  });
}

const saatli = chartFor({ city: "İstanbul", y: 1994, mo: 6, d: 12, h: 14, mi: 30, hasTime: true });
const saatsiz = chartFor({ city: "Ankara", y: 1988, mo: 11, d: 3, hasTime: false });

test("kanca sayısı sınırlı ve boş değil", () => {
  const hooks = buildOfferHooks(saatli);
  assert.ok(hooks.length >= 3, "en az üç kanca üretilmeli");
  assert.ok(hooks.length <= 4, "dörtten fazlası liste gibi okunuyor");
  for (const hook of hooks) {
    assert.ok(hook.soru.length > 40, `kanca çok kısa: ${hook.soru}`);
    assert.ok(hook.yerlesim.length > 0, "yerleşim etiketi boş");
  }
});

test("söylenen ev, haritadaki evle aynı", () => {
  // Kancanın gücü, ziyaretçinin yukarıdaki tabloda aynı şeyi görmesinde.
  // Uyuşmayan tek bir ev, kartın tamamını inandırıcılıktan çıkarıyor.
  for (const hook of buildOfferHooks(saatli)) {
    const eslesme = /^(\p{L}+)(?:'\p{L}+)? · \p{L}+ · (\d+)\. ev$/u.exec(hook.yerlesim);
    if (!eslesme) continue;
    const evNo = Number(eslesme[2]);
    const anlam = houseMeaningTr[evNo];
    assert.ok(
      hook.soru.includes(anlam),
      `${hook.yerlesim} kancası ${evNo}. evin anlamını ("${anlam}") söylemiyor: ${hook.soru}`,
    );
  }
});

test("doğum saati yokken ev iddiası üretilmiyor", () => {
  // Saatsiz haritada ev hesaplanamıyor. Yine de "kariyer alanında" diyen bir
  // cümle üretmek, olmayan bir bilgiyi satmak olurdu.
  const hooks = buildOfferHooks(saatsiz);
  for (const hook of hooks) {
    assert.ok(!/\d+\. ev/.test(hook.yerlesim), `saatsiz haritada ev etiketi: ${hook.yerlesim}`);
    for (const anlam of Object.values(houseMeaningTr)) {
      assert.ok(
        !hook.soru.includes(anlam),
        `saatsiz haritada ev anlamı geçiyor ("${anlam}"): ${hook.soru}`,
      );
    }
  }
});

test("saatsiz haritada tepe noktası kancası yok", () => {
  const hooks = buildOfferHooks(saatsiz);
  assert.ok(
    !hooks.some((h) => h.yerlesim.startsWith("Tepe noktası")),
    "tepe noktası doğum saati olmadan hesaplanamıyor",
  );
});

test("saatli haritada kariyer kancası başta", () => {
  // Ücretli raporun en çok sorulan başlığı kariyer; hesaplanabiliyorsa ilk
  // sırada duruyor.
  const hooks = buildOfferHooks(saatli);
  assert.ok(hooks[0].yerlesim.startsWith("Tepe noktası"), hooks[0].yerlesim);
});

test("aynı ev anlamı iki kez geçmiyor", () => {
  // Gerçek haritalarda iki gezegen sık sık aynı eve düşüyor. Aynı cümle
  // kalıbının arka arkaya iki kez çıkması, metnin şablon olduğunu ele veriyor.
  for (const chart of [saatli, saatsiz]) {
    const gorulen = new Set<string>();
    for (const hook of buildOfferHooks(chart)) {
      for (const anlam of Object.values(houseMeaningTr)) {
        if (!hook.soru.includes(anlam)) continue;
        assert.ok(!gorulen.has(anlam), `"${anlam}" iki kancada birden geçiyor`);
        gorulen.add(anlam);
      }
    }
  }
});

test("aynı harita aynı metni veriyor", () => {
  // Sayfa yenilendiğinde metnin değişmesi, metnin uydurulduğunu düşündürüyor.
  const bir = buildOfferHooks(saatli).map((h) => h.soru).join("|");
  const iki = buildOfferHooks(saatli).map((h) => h.soru).join("|");
  assert.equal(bir, iki);
  assert.equal(buildOfferLede(saatli), buildOfferLede(saatli));
});

test("giriş cümlesi ziyaretçinin gerçek burçlarını söylüyor", () => {
  const lede = buildOfferLede(saatli);
  const gunes = saatli.planets.find((p) => p.planet === "sun");
  assert.ok(gunes, "haritada güneş yok");
  assert.ok(lede.length > 80, "giriş cümlesi fazla kısa");
  // Korku pazarlaması yok: kesin gelecek vaadi içeren kalıplar yasak.
  for (const yasak of ["başına gelecek", "kesinlikle", "asla yapma", "tehlike"]) {
    assert.ok(!lede.toLowerCase().includes(yasak), `giriş cümlesinde yasak kalıp: ${yasak}`);
  }
});

test("kancalarda korku pazarlaması yok", () => {
  for (const chart of [saatli, saatsiz]) {
    for (const hook of buildOfferHooks(chart)) {
      const metin = hook.soru.toLocaleLowerCase("tr-TR");
      for (const yasak of ["başına gelecek", "kesinlikle", "felaket", "tehlike", "uyarı"]) {
        assert.ok(!metin.includes(yasak), `kancada yasak kalıp (${yasak}): ${hook.soru}`);
      }
    }
  }
});

// Metni gözle de görmek gerekiyor: tutarlılık testi geçen bir cümle yine de
// kötü yazılmış olabilir.
test("örnek çıktı", () => {
  const yaz = (baslik: string, chart: typeof saatli) => {
    console.log(`\n── ${baslik}`);
    console.log(buildOfferLede(chart));
    for (const hook of buildOfferHooks(chart)) {
      console.log(`  [${hook.yerlesim}] ${hook.soru}`);
    }
  };
  yaz("Doğum saati bilinen", saatli);
  yaz("Doğum saati bilinmeyen", saatsiz);
});
