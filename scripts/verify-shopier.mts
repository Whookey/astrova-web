// Shopier imza matematiğinin doğrulaması.
//
// Bu katmanın tamamı tek bir soruya bakıyor: gelen bildirim gerçekten
// Shopier'den mi geldi. Yanlış hesaplanan bir imzanın iki hâli var ve ikisi de
// sessiz — ya her gerçek ödeme sahte sanılıp reddedilir (müşteri parayı öder,
// raporu hiç gelmez), ya da doğrulama fiilen çalışmaz ve callback adresi bedava
// rapor kuponuna döner. İkisi de üretimde geç fark edilir.
//
// Bu yüzden formüller burada, Shopier'in yayımlanmış PHP entegrasyonundaki
// hesabın birebir aynısına karşı sınanıyor. Beklenen imzalar testin kendi
// koduyla değil bağımsız olarak yeniden üretiliyor: bir kütüphaneyi kendi
// çıktısına karşı doğrulamak hiçbir şey doğrulamaz.
//
// Çalıştırmak için:  npm run verify:shopier

import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildShopierCheckout,
  isSuccessfulPayment,
  parseShopierCallback,
  splitFullName,
  verifyShopierSignature,
} from "../lib/payments/shopier.ts";

const SECRET = "test_api_secret_0123456789";
const ORDER = "AST-K7M2QX";

/** Shopier'in PHP tarafındaki hesabın aynısı, elle. */
function phpSignature(secret: string, ...parts: string[]) {
  return createHmac("sha256", secret).update(parts.join("")).digest("base64");
}

/** Shopier'in geri bildirimini, tarayıcının gönderdiği hâliyle kurar. */
function callbackBody(fields: Record<string, string>) {
  return new URLSearchParams(fields);
}

test("odeme formu, Shopier'in bekledigi imzayi uretir", () => {
  const form = buildShopierCheckout({
    apiKey: "test_api_key",
    apiSecret: SECRET,
    websiteIndex: "1",
    platformOrderId: ORDER,
    productName: "Astrova detayli dogum haritasi raporu",
    amount: 249.99,
    currency: "TRY",
    buyerName: "Ayse",
    buyerSurname: "Yilmaz",
    buyerEmail: "ayse@example.com",
    buyerPhone: "05551112233",
  });

  const f = form.fields;

  // random_nr + platform_order_id + total_order_value + currency
  const expected = phpSignature(
    SECRET,
    f.random_nr,
    f.platform_order_id,
    f.total_order_value,
    f.currency,
  );

  assert.equal(f.signature, expected, "form imzasi PHP referansiyla eslesmiyor");

  // İmzalanan tutar ile gönderilen tutar aynı dizge olmalı: "249.9" ile
  // "249.90" aynı sayı, farklı bayt, ve Shopier baytı hash'liyor.
  assert.equal(f.total_order_value, "249.99");
  assert.equal(f.currency, "0", "TRY, Shopier'de 0 indeksi");
  assert.equal(f.product_type, "1", "PDF indirilebilir urun");
  assert.equal(f.platform_order_id, ORDER, "referans kodu degismeden gitmeli");
  assert.match(f.random_nr, /^\d{6}$/);
  assert.equal(form.action, "https://www.shopier.com/ShowProduct/api_pay4.php");

  // Boş bırakılan zorunlu alan kalmamalı: Shopier formu reddeder ve alıcı
  // ödeme sayfası yerine hata görür.
  for (const key of [
    "API_key",
    "website_index",
    "buyer_name",
    "buyer_surname",
    "buyer_email",
    "billing_address",
    "billing_city",
    "billing_country",
    "billing_postcode",
    "shipping_address",
    "shipping_city",
    "shipping_country",
    "shipping_postcode",
  ]) {
    assert.ok(f[key] && f[key].length > 0, key + " bos gonderiliyor");
  }
});

test("tutar her zaman iki ondalikla imzalanir", () => {
  const form = buildShopierCheckout({
    apiKey: "k",
    apiSecret: SECRET,
    websiteIndex: "1",
    platformOrderId: ORDER,
    productName: "x",
    amount: 249,
    currency: "TRY",
    buyerName: "A",
    buyerSurname: "B",
    buyerEmail: "a@b.co",
    buyerPhone: "",
  });

  assert.equal(form.fields.total_order_value, "249.00");
  assert.equal(
    form.fields.signature,
    phpSignature(SECRET, form.fields.random_nr, ORDER, "249.00", "0"),
  );
});

test("her cagri yeni bir random_nr uretir", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 50; i += 1) {
    const form = buildShopierCheckout({
      apiKey: "k",
      apiSecret: SECRET,
      websiteIndex: "1",
      platformOrderId: ORDER,
      productName: "x",
      amount: 249,
      currency: "TRY",
      buyerName: "A",
      buyerSurname: "B",
      buyerEmail: "a@b.co",
      buyerPhone: "",
    });
    seen.add(form.fields.random_nr);
  }
  assert.ok(seen.size > 40, "random_nr yeterince degismiyor");
});

test("geri bildirim - belgelenmis imza (random_nr + platform_order_id)", () => {
  const randomNr = "482913";
  const signature = phpSignature(SECRET, randomNr, ORDER);

  const callback = parseShopierCallback(
    callbackBody({
      platform_order_id: ORDER,
      random_nr: randomNr,
      signature,
      status: "success",
      payment_id: "998877",
      installment: "0",
      email: "ayse@example.com",
    }),
  );

  assert.ok(verifyShopierSignature(callback, SECRET), "gecerli imza reddedildi");
  assert.ok(isSuccessfulPayment(callback.status));
  assert.equal(callback.platformOrderId, ORDER);
  assert.equal(callback.paymentId, "998877");
});

test("geri bildirim - tutari da imzalayan modul surumu", () => {
  const randomNr = "175002";
  const signature = phpSignature(SECRET, randomNr, ORDER, "249.99", "0");

  const callback = parseShopierCallback(
    callbackBody({
      platform_order_id: ORDER,
      random_nr: randomNr,
      signature,
      status: "success",
      total_order_value: "249.99",
      currency: "0",
    }),
  );

  assert.ok(verifyShopierSignature(callback, SECRET), "ikinci formul reddedildi");
});

test("geri bildirim - sahte imza reddedilir", () => {
  const randomNr = "482913";

  const forged = parseShopierCallback(
    callbackBody({
      platform_order_id: ORDER,
      random_nr: randomNr,
      signature: phpSignature("baska_bir_secret", randomNr, ORDER),
      status: "success",
    }),
  );
  assert.equal(verifyShopierSignature(forged, SECRET), false, "yanlis secret kabul edildi");

  // Başka bir siparişin gerçek imzası bu siparişe yapıştırılamaz.
  const replayed = parseShopierCallback(
    callbackBody({
      platform_order_id: "AST-XXXXXX",
      random_nr: randomNr,
      signature: phpSignature(SECRET, randomNr, ORDER),
      status: "success",
    }),
  );
  assert.equal(verifyShopierSignature(replayed, SECRET), false, "imza baska siparise tasindi");

  // İmzasız istek — callback adresini bulan herkes.
  const bare = parseShopierCallback(
    callbackBody({ platform_order_id: ORDER, status: "success" }),
  );
  assert.equal(verifyShopierSignature(bare, SECRET), false, "imzasiz istek kabul edildi");

  // Secret tanımlı değilken hiçbir şey doğrulanamaz.
  assert.equal(
    verifyShopierSignature(
      parseShopierCallback(
        callbackBody({
          platform_order_id: ORDER,
          random_nr: randomNr,
          signature: phpSignature("", randomNr, ORDER),
          status: "success",
        }),
      ),
      "",
    ),
    false,
    "secret bosken dogrulama gecti",
  );
});

test("form kodlamasi arti isaretini bosluga cevirse bile imza tutar", () => {
  // Base64 imzalarda "+" geçer ve form gövdesinde boşluğa dönüşebilir. Bunu
  // geri koymayan bir doğrulama, imzaların yaklaşık dörtte birini reddeder.
  let randomNr = "";
  let signature = "";
  for (let i = 100000; i < 100400; i += 1) {
    const candidate = phpSignature(SECRET, String(i), ORDER);
    if (candidate.includes("+")) {
      randomNr = String(i);
      signature = candidate;
      break;
    }
  }
  assert.ok(signature, "arti iceren ornek imza bulunamadi");

  const callback = parseShopierCallback(
    callbackBody({
      platform_order_id: ORDER,
      random_nr: randomNr,
      signature: signature.replace(/\+/g, " "),
      status: "success",
    }),
  );

  assert.ok(verifyShopierSignature(callback, SECRET), "arti-bosluk donusumu imzayi kirdi");
});

test("Shopier'in farkli alan yazimlari okunur", () => {
  const callback = parseShopierCallback(
    callbackBody({
      platformOrderId: ORDER,
      randomNr: "123456",
      signature: "x",
      status: "SUCCESS",
      paymentId: "42",
      buyer_email: "AYSE@Example.com",
    }),
  );

  assert.equal(callback.platformOrderId, ORDER);
  assert.equal(callback.randomNumber, "123456");
  assert.equal(callback.paymentId, "42");
  assert.equal(callback.status, "success", "durum kucuk harfe indirilmeli");
  assert.equal(callback.email, "ayse@example.com", "adres kucuk harfe indirilmeli");
});

test("basari durumu, modul surumlerine gore farkli yazilir", () => {
  for (const ok of ["success", "1", "true"]) {
    assert.ok(isSuccessfulPayment(ok), ok + " basari sayilmadi");
  }
  for (const notOk of ["failed", "0", "", "pending", "cancelled"]) {
    assert.equal(isSuccessfulPayment(notOk), false, notOk + " basari sayildi");
  }
});

test("ad soyad ayrimi, tek isimde de bos alan birakmaz", () => {
  assert.deepEqual(splitFullName("Ayse Yilmaz"), { name: "Ayse", surname: "Yilmaz" });
  assert.deepEqual(splitFullName("  Mehmet   Ali  Kaya "), {
    name: "Mehmet Ali",
    surname: "Kaya",
  });
  // Shopier boş buyer_surname ile formu reddeder.
  assert.deepEqual(splitFullName("Ayse"), { name: "Ayse", surname: "Ayse" });
  assert.deepEqual(splitFullName("   "), { name: "", surname: "" });
});
