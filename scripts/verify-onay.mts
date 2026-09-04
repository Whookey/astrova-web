// Elle teslim onayının sınanması.
//
// iyzico'nun link yönteminde ödeme bildirimi hiç gelmiyor, yani ücretli raporu
// teslim eden tek hareket satıcının imzalı bağlantıya tıklaması. Bu zincirin
// iki ayrı yönü var ve ikisi de sessizce bozuluyor:
//
//   · İmza gevşerse uç bedava rapor kuponuna dönüşür. Sipariş kodu altı
//     karakter ve kodu zaten alıcının kendisi biliyor -- doğrulama zayıflarsa
//     ödemeden raporu almanın yolu, kendi kodunu adrese yazmaktan ibaret olur.
//     Hiçbir yerde hata görünmez; yalnızca ödenmemiş raporlar teslim edilir.
//
//   · İmza fazla katılaşırsa (biçim değişir, etiket kayar) satıcının elindeki
//     bağlantı çalışmaz ve ödemesi alınmış siparişler teslim edilemez. Bu da
//     sessizdir: satıcı "bağlantı geçersiz" ekranını kendi hatası sanır.
//
// Ortam değişkenleri içe aktarımdan ÖNCE kuruluyor: lib/config/env.ts
// process.env'i modül yüklenirken bir kez okuyor.
//
// Çalıştırmak için:  npm run verify:onay

import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const KOK = dirname(dirname(fileURLToPath(import.meta.url)));

process.env.CRON_SECRET = "sinama-sirri-cok-uzun-ve-rastgele-olsun-0123456789";
process.env.ORDER_NOTIFY_EMAIL = "satici@ornek.com";
process.env.NEXT_PUBLIC_SITE_URL = "https://astro-va.com";

const { teslimOnayBaglantisi, teslimOnayImzasiGecerli } = await import(
  "../lib/orders/teslim-onayi.ts"
);

/** Üretilen bağlantıdaki imzayı çıkarır. */
function imzaAl(kod: string): string {
  const url = teslimOnayBaglantisi(kod);
  assert.ok(url, `${kod} için bağlantı üretilmedi`);
  return new URL(url).searchParams.get("imza") ?? "";
}

// ---------------------------------------------------------------------------
// Bağlantının biçimi
// ---------------------------------------------------------------------------

test("bağlantı doğru uca, kod ve imzayla üretiliyor", () => {
  const url = teslimOnayBaglantisi("AST-ABC234");
  assert.ok(url);

  const adres = new URL(url);
  assert.equal(adres.origin, "https://astro-va.com");
  assert.equal(adres.pathname, "/api/natal/onay");
  assert.equal(adres.searchParams.get("kod"), "AST-ABC234");
  // HMAC-SHA256, onaltılık: 64 karakter. Uzunluk sabitse imza da sabittir;
  // kısalan bir imza, sessizce zayıflamış bir doğrulama demek.
  assert.match(adres.searchParams.get("imza") ?? "", /^[0-9a-f]{64}$/);
});

test("sır ve kod aynıysa imza da aynı — bağlantı yeniden üretilebilir", () => {
  // Satıcının elindeki eski posta, yeni bir dağıtımdan sonra da çalışmalı.
  assert.equal(imzaAl("AST-ABC234"), imzaAl("AST-ABC234"));
});

test("biçimi bozuk sipariş kodu için bağlantı üretilmiyor", () => {
  for (const kod of ["", "ABC234", "AST-abc234", "AST-ABC2345", "AST-ABC23"]) {
    assert.equal(teslimOnayBaglantisi(kod), null, `${kod} kabul edilmemeliydi`);
  }
});

// ---------------------------------------------------------------------------
// Doğrulama
// ---------------------------------------------------------------------------

test("kendi imzası kabul ediliyor", () => {
  assert.equal(teslimOnayImzasiGecerli("AST-ABC234", imzaAl("AST-ABC234")), true);
});

test("başka siparişin imzası bu siparişi açmıyor", () => {
  // Zincirdeki en önemli madde. İmza koda bağlı olmasaydı, tek bir gerçek
  // bağlantıyı eline geçiren kişi koddaki harfleri değiştirerek her siparişi
  // teslim ettirebilirdi.
  assert.equal(teslimOnayImzasiGecerli("AST-ABC234", imzaAl("AST-XYZ789")), false);
});

test("kurcalanmış imza reddediliyor", () => {
  const imza = imzaAl("AST-ABC234");
  const bozuk = (imza[0] === "a" ? "b" : "a") + imza.slice(1);
  assert.equal(teslimOnayImzasiGecerli("AST-ABC234", bozuk), false);
});

test("kısa, boş ve saçma imzalar reddediliyor", () => {
  for (const imza of ["", "0", "deadbeef", "z".repeat(64)]) {
    assert.equal(teslimOnayImzasiGecerli("AST-ABC234", imza), false, `${imza} kabul edildi`);
  }
});

test("büyük/küçük harf ve boşluk toleransı imzayı gevşetmiyor", () => {
  const imza = imzaAl("AST-ABC234");
  // Posta uygulamaları adresi bazen boşlukla sarıyor; büyük harfe çeviren de
  // var. İkisi de kabul edilmeli...
  assert.equal(teslimOnayImzasiGecerli("AST-ABC234", `  ${imza.toUpperCase()}  `), true);
  // ...ama tolerans burada bitiyor: eksik bir karakter hâlâ ret.
  assert.equal(teslimOnayImzasiGecerli("AST-ABC234", imza.slice(0, -1)), false);
});

// ---------------------------------------------------------------------------
// Eksik kurulum
// ---------------------------------------------------------------------------
//
// Ayrı bir süreçte, çünkü env.ts ortamı modül yüklenirken bir kez okuyor.
// Sınanan şey şu: kurulum eksikken satıcıya çalışmayan bir düğme gönderilmiyor.

function altSurecteBaglanti(env: Record<string, string>): string {
  const kod = `
    const { teslimOnayBaglantisi } = await import("@/lib/orders/teslim-onayi.ts");
    process.stdout.write(String(teslimOnayBaglantisi("AST-ABC234")));
  `;
  return execFileSync(
    process.execPath,
    ["--import", "./scripts/ts-alias.mjs", "--input-type=module", "-e", kod],
    {
      cwd: KOK,
      encoding: "utf8",
      env: { ...process.env, ...env },
    },
  ).trim();
}

test("CRON_SECRET yoksa bağlantı üretilmiyor", () => {
  assert.equal(altSurecteBaglanti({ CRON_SECRET: "" }), "null");
});

test("ORDER_NOTIFY_EMAIL yoksa bağlantı üretilmiyor", () => {
  assert.equal(altSurecteBaglanti({ ORDER_NOTIFY_EMAIL: "" }), "null");
});
