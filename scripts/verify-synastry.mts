// Sinastri doğrulayıcısının sınanması.
//
// Bu katman ilişki raporunun tek güvencesi: model iki haritayı karıştırdığında
// yakalayan başka bir şey yok. Ama iki yönlü çalışmak zorunda ve iki yanlışın
// maliyeti farklı. Kaçırılan bir hata, parasını ödemiş müşteriye yanlış harita
// satar. Yanlış yere yakalanan bir hata ise kusursuz bir raporu reddeder: model
// çağrısı boşa gider, sipariş bir sonraki süpürgeye kalır ve bu üretimde
// yalnızca "rapor neden gecikti" olarak görünür.
//
// Aşağıdaki doğru cümlelerin hepsi gerçekten üretilmiş metinlerden alındı ve
// hepsi bir noktada yanlışlıkla reddedildi. Testte durmalarının sebebi bu:
// hangi cümlenin denetimi kandırdığını hatırlamak, kuralı hatırlamaktan zor.
//
// Çalıştırmak için:  npm run verify:synastry

import assert from "node:assert/strict";
import test from "node:test";
import { buildNatalChart } from "../lib/astrology/natal.ts";
import { findCity } from "../lib/astrology/cities.ts";
import { buildSynastryFacts } from "../lib/report/synastry-facts.ts";
import { verifySynastry } from "../lib/report/synastry-verify.ts";
import { genitive, possessed } from "../lib/format/turkish.ts";

function chartFor(input: {
  city: string;
  y: number;
  mo: number;
  d: number;
  h?: number;
  mi?: number;
  t: boolean;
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
    hasBirthTime: input.t,
  });
}

// Ayşe  — Güneş İkizler, Ay Balık,  Merkür İkizler, Venüs Boğa, Yükselen Terazi
// Mehmet — Güneş Kova,    Ay Yengeç, Merkür Kova,    Venüs Koç,  Yükselen Kova
const facts = buildSynastryFacts({
  a: {
    name: "Ayşe",
    chart: chartFor({ city: "İstanbul", y: 1990, mo: 6, d: 15, h: 14, mi: 30, t: true }),
    birthLabel: "15 Haziran 1990, 14:30",
    cityName: "İstanbul",
  },
  b: {
    name: "Mehmet",
    chart: chartFor({ city: "Ankara", y: 1985, mo: 2, d: 3, h: 7, mi: 5, t: true }),
    birthLabel: "3 Şubat 1985, 07:05",
    cityName: "Ankara",
  },
});

/** Doğum saati bilinmeyen ikinci kişi: ev ve yükselen iddiaları yasak. */
const withoutTime = buildSynastryFacts({
  a: {
    name: "Ayşe",
    chart: chartFor({ city: "İstanbul", y: 1990, mo: 6, d: 15, h: 14, mi: 30, t: true }),
    birthLabel: "15 Haziran 1990, 14:30",
    cityName: "İstanbul",
  },
  b: {
    name: "Mehmet",
    chart: chartFor({ city: "Ankara", y: 1985, mo: 2, d: 3, t: false }),
    birthLabel: "3 Şubat 1985",
    cityName: "Ankara",
  },
});

test("doğru cümleler reddedilmiyor", () => {
  const clean: Array<[string, string]> = [
    // Türkçe niteleyeni öne alır. Yalnızca gezegenden sonra burç arayan bir
    // denetim, ikinci burcu birinci gezegene yazıyordu.
    [
      "burç önce",
      "Ayşe'nin Balık burcundaki Ay'ı ile Mehmet'in Yengeç burcundaki Ay'ı arasındaki uyum belirgin.",
    ],
    [
      "kesme işaretli burç önce",
      "Ayşe'nin İkizler'deki Merkür'ü ile Mehmet'in Kova'daki Merkür'ü arasındaki akış rahat.",
    ],
    // "Ayşe" içinde "Ay" var: isim eşleşmesi gezegen eşleşmesini yenmezse
    // uydurma bir Güneş–Ay teması raporlanıyordu.
    [
      "isim gezegen adını yutmuyor",
      "Mehmet'in bağımsızlık ihtiyacı ile Ayşe'nin derinlik arayışı burada karşılaşıyor.",
    ],
    [
      "yükselen ayrı bir özne",
      "Ayşe'nin Ay'ı Balık'ta, Terazi yükseleniyle birlikte yumuşak bir dış görünüş veriyor.",
    ],
    ["gezegenden sonra burç", "Ayşe'nin Venüs'ü Boğa'da duruyor."],
  ];

  for (const [label, text] of clean) {
    const found = verifySynastry(text, facts);
    assert.deepEqual(
      found.map((v) => v.detail),
      [],
      `"${label}" reddedilmemeliydi`,
    );
  }
});

test("yanlış yerleşimler yakalanıyor", () => {
  const wrong: Array<[string, string, string]> = [
    ["yanlış burç", "Ayşe'nin Venüs'ü Akrep'te duruyor.", "planet_sign"],
    ["yanlış burç, burç önce", "Mehmet'in Aslan'daki Ay'ı gösterişli.", "planet_sign"],
    ["yanlış yükselen", "Ayşe'nin yükseleni Koç, bu da onu aceleci yapıyor.", "planet_sign"],
  ];

  for (const [label, text, kind] of wrong) {
    const found = verifySynastry(text, facts);
    assert.equal(found.length, 1, `"${label}" tam bir ihlal vermeliydi`);
    assert.equal(found[0].kind, kind, `"${label}" yanlış türde raporlandı`);
  }
});

test("olmayan temas yakalanıyor", () => {
  // Mehmet'in Güneş'i Kova 14°20', Ay'ı Yengeç 12°48' — arada açı yok.
  const found = verifySynastry(
    "Mehmet'in Güneş'i ile Mehmet'in Ay'ı arasında güçlü bir gerilim var.",
    facts,
  );
  assert.equal(found.length, 1);
  assert.equal(found[0].kind, "invented_synastry_aspect");
});

test("gerçek temas kabul ediliyor", () => {
  // Olgu sayfasındaki ilk çapraz açı hangisiyse onun üzerinden yazılan bir
  // cümle geçmeli; aksi hâlde denetim her ilişki cümlesini reddederdi.
  const aspect = facts.aspects[0];
  assert.ok(aspect, "test verisinde en az bir çapraz açı olmalı");

  const sentence =
    `${genitive(facts.a.name)} ${possessed(facts.a.facts.planets.find((p) => p.planet === aspect.a)!.nameTr)} ` +
    `ile ${genitive(facts.b.name)} ${possessed(facts.b.facts.planets.find((p) => p.planet === aspect.b)!.nameTr)} ` +
    "arasındaki gerilim belirgin.";

  assert.deepEqual(
    verifySynastry(sentence, facts).map((v) => v.detail),
    [],
  );
});

test("doğum saati bilinmiyorken ev ve yükselen yasak", () => {
  const houses = verifySynastry(
    "Ayşe'nin Venüs'ü Mehmet'in 7. evine düşüyor.",
    withoutTime,
  );
  assert.equal(houses.length, 1);
  assert.equal(houses[0].kind, "house_without_time");

  const angle = verifySynastry("Mehmet'in yükseleni Aslan.", withoutTime);
  assert.equal(angle.length, 1);
  assert.equal(angle[0].kind, "angles_without_time");
});

test("Türkçe ekler doğru üretiliyor", () => {
  // Olgu sayfası bu ekleri modele veriyor ve model de rapora kopyalıyor:
  // "Ayşe'in" yazan bir olgu sayfası, müşterinin okuduğu metne kadar gider.
  assert.equal(genitive("Ayşe"), "Ayşe'nin");
  assert.equal(genitive("Mehmet"), "Mehmet'in");
  assert.equal(genitive("Burak"), "Burak'ın");
  assert.equal(genitive("Ceyda"), "Ceyda'nın");
  assert.equal(genitive("Umut"), "Umut'un");
  assert.equal(genitive("Gökçe"), "Gökçe'nin");

  assert.equal(possessed("Güneş"), "Güneş'i");
  assert.equal(possessed("Ay"), "Ay'ı");
  assert.equal(possessed("Venüs"), "Venüs'ü");
  assert.equal(possessed("Plüton"), "Plüton'u");
  assert.equal(possessed("Mars"), "Mars'ı");
});
