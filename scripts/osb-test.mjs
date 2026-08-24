#!/usr/bin/env node
//
// Shopier OSB ucunu uçtan uca sınar.
//
// İmza formülünü burada ikinci kez, elle yazar ve gerçek HTTP isteğiyle
// /api/natal/bildirim ucuna gönderir. Amaç iki yönlü: Shopier'in ürettiği
// imzanın kabul edildiğini ve uydurma imzanın reddedildiğini aynı anda
// kanıtlamak. Biri tutmazsa ya ödeme alınıp rapor gönderilmez, ya da uç
// bedava rapor kuponuna döner.
//
// Kullanım:
//   node scripts/osb-test.mjs [taban-adres]
//
// Ortam değişkenleri SHOPIER_OSB_KULLANICI ve SHOPIER_OSB_SIFRE, sunucuda
// tanımlı olanlarla aynı olmalıdır — test imzayı onlarla üretir.

import { createHmac } from "node:crypto";

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "");
const URL_BILDIRIM = `${BASE}/api/natal/bildirim`;

const KULLANICI = process.env.SHOPIER_OSB_KULLANICI || "";
const SIFRE = process.env.SHOPIER_OSB_SIFRE || "";

if (!KULLANICI || !SIFRE) {
  console.error(
    "SHOPIER_OSB_KULLANICI ve SHOPIER_OSB_SIFRE tanımlı değil.\n" +
      "Sunucuyu hangi değerlerle başlattıysan aynısını bu betiğe de ver.",
  );
  process.exit(1);
}

const hatalar = [];

function kontrol(ad, kosul, ek = "") {
  console.log((kosul ? "  OK   " : "  FAIL ") + ad + (ek ? `  ${ek}` : ""));
  if (!kosul) hatalar.push(ad);
}

/** Shopier'in PHP örneğindeki formül: hash_hmac('sha256', res.kullanici, sifre) */
function imzala(res, { kodlama = "hex", sira = "res+kullanici" } = {}) {
  const veri = sira === "res+kullanici" ? `${res}${KULLANICI}` : `${KULLANICI}${res}`;
  return createHmac("sha256", SIFRE).update(veri, "utf8").digest(kodlama);
}

function govde(degisiklik = {}) {
  const veri = {
    email: "müşteri@ornek.com",
    orderid: "845263364",
    currency: "TL",
    price: "249.99",
    buyername: "Ayşe",
    buyersurname: "Yıldırım",
    productcount: 1,
    productid: "50076101",
    productlist: ["50076101"],
    chatdetails: "",
    customernote: "",
    istest: "0",
    ...degisiklik,
  };
  return Buffer.from(JSON.stringify(veri), "utf8").toString("base64");
}

async function gonder(res, hash) {
  const form = new URLSearchParams();
  form.set("res", res);
  form.set("hash", hash);

  const yanit = await fetch(URL_BILDIRIM, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  return { durum: yanit.status, govde: (await yanit.text()).trim() };
}

console.log(`Hedef: ${URL_BILDIRIM}\n`);

console.log("[1] Shopier'in ürettiği imza kabul ediliyor mu");
{
  // istest=1: panelin "test bildirimi gönder" düğmesinin gönderdiği şey.
  // Sipariş eşleştirmeye girmeden success dönmeli, mail atmamalı.
  const res = govde({ istest: "1" });
  for (const [ad, secenek] of [
    ["hex  res+kullanici", { kodlama: "hex", sira: "res+kullanici" }],
    ["b64  res+kullanici", { kodlama: "base64", sira: "res+kullanici" }],
    ["hex  kullanici+res", { kodlama: "hex", sira: "kullanici+res" }],
    ["b64  kullanici+res", { kodlama: "base64", sira: "kullanici+res" }],
  ]) {
    const s = await gonder(res, imzala(res, secenek));
    kontrol(`${ad} kabul edildi`, s.durum === 200 && s.govde === "success", `${s.durum} ${s.govde}`);
  }

  const s = await gonder(res, imzala(res).toUpperCase());
  kontrol("büyük harfli hex kabul edildi", s.durum === 200 && s.govde === "success", `${s.durum} ${s.govde}`);
}

console.log("\n[2] Sahte ve kurcalanmış imzalar reddediliyor mu");
{
  const res = govde({ istest: "1" });
  const gecerli = imzala(res);

  const denemeler = [
    ["tek karakteri değişmiş imza", gecerli.slice(0, -1) + (gecerli.at(-1) === "0" ? "1" : "0"), res],
    ["boş imza", "", res],
    ["anlamsız imza", "////", res],
    ["başka gövdenin imzası", imzala(govde({ orderid: "999", price: "1.00", istest: "1" })), res],
  ];

  for (const [ad, hash, govdeMetni] of denemeler) {
    const s = await gonder(govdeMetni, hash);
    // Boş imza alan eksikliği (400), diğerleri imza reddi (401) döner.
    const reddedildi = s.durum === 401 || s.durum === 400;
    kontrol(`${ad} reddedildi`, reddedildi && s.govde !== "success", `${s.durum} ${s.govde}`);
  }

  // Gövdeyi değiştirip eski imzayı kullanmak: tutar oynatma denemesi.
  const oynanmis = govde({ price: "1.00", istest: "1" });
  const s = await gonder(oynanmis, gecerli);
  kontrol(
    "tutar değiştirilince eski imza reddedildi",
    s.durum === 401 && s.govde !== "success",
    `${s.durum} ${s.govde}`,
  );
}

console.log("\n[3] Bozuk gövde çökertmiyor mu");
{
  for (const [ad, res] of [
    ["base64 olmayan gövde", "bu-base64-degil!"],
    ["json olmayan gövde", Buffer.from("json degil", "utf8").toString("base64")],
  ]) {
    const s = await gonder(res, imzala(res));
    kontrol(`${ad} 400 ile karşılandı`, s.durum === 400 && s.govde !== "success", `${s.durum} ${s.govde}`);
  }

  const bos = await fetch(URL_BILDIRIM, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "",
  });
  const bosGovde = (await bos.text()).trim();
  kontrol("alansız istek 400 döndü", bos.status === 400 && bosGovde !== "success", `${bos.status} ${bosGovde}`);
}

console.log("\n" + "=".repeat(62));
if (hatalar.length) {
  console.log(`BAŞARISIZ: ${hatalar.length} kontrol`);
  for (const h of hatalar) console.log("  -", h);
  process.exit(1);
}
console.log("OSB TESTİ BAŞARILI — uç, Shopier'in imza formülünü doğru uyguluyor");
