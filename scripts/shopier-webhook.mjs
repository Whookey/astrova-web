#!/usr/bin/env node
//
// Shopier webhook aboneliği yönetimi — PAT ile, uygulama incelemesi olmadan.
//
// Shopier'in "Uygulama" modeli her uygulamayı (listed ve unlisted dahil)
// incelemeye tabi tutar. Kendi mağazan için kendi yazdığın entegrasyonda bu
// gereksiz bir bekleme: Personal Access Token tam olarak bu durum için var —
// "developing a solution just for your own usage".
//
// Bu betik PAT ile webhook aboneliği oluşturur ve Shopier'in yalnızca bu ilk
// yanıtta döndürdüğü imzalama token'ını yazdırır. O token kaybolursa aboneliği
// silip yeniden oluşturmak gerekir, o yüzden ekranda büyük harflerle çıkar.
//
// Kullanım:
//   node scripts/shopier-webhook.mjs list
//   node scripts/shopier-webhook.mjs create
//   node scripts/shopier-webhook.mjs delete <abonelik-id>
//
// PAT'i ya SHOPIER_PAT ortam değişkeninden ya da komuta eklenen --pat=... ile
// verirsin. Dosyaya yazılmaz: PAT hesabın tamamına erişim verir ve buradaki
// tek işi bir kereliğine abonelik kurmaktır.

import { readFileSync } from "node:fs";

const API = "https://api.shopier.com/v1/webhooks";
const EVENT = "order.created";

function siteUrl() {
  // .env.local zaten doğru adresi biliyor; ikinci bir yere yazmak, ikisinin
  // birbirinden ayrı düşmesi demek.
  try {
    const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
    const match = /^NEXT_PUBLIC_SITE_URL=(.*)$/m.exec(env);
    if (match) return match[1].trim().replace(/\/+$/, "");
  } catch {
    // .env.local yoksa aşağıdaki hata mesajı yönlendirir.
  }
  return "";
}

function pat() {
  const fromArg = process.argv.find((a) => a.startsWith("--pat="));
  const value = fromArg ? fromArg.slice(6) : (process.env.SHOPIER_PAT ?? "");
  if (!value.trim()) {
    console.error(
      "PAT yok.\n" +
        "Shopier > Hesap Yönetimi > Personal Access Token bölümünden oluştur\n" +
        "(önce iki adımlı doğrulama açık olmalı), sonra:\n\n" +
        "  node scripts/shopier-webhook.mjs create --pat=BURAYA\n",
    );
    process.exit(1);
  }
  return value.trim();
}

async function call(method, path = "", body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${pat()}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }

  if (!response.ok) {
    console.error(`Shopier ${response.status} döndü:`);
    console.error(parsed);
    process.exit(1);
  }
  return parsed;
}

const command = process.argv[2] ?? "list";

// Önce kimlik: PAT eksikken "abonelik oluşturuluyor" yazıp hemen ardından
// hata vermek, olmamış bir işi olmuş gibi gösterir.
pat();

if (command === "list") {
  const data = await call("GET");
  console.log("Mevcut webhook abonelikleri:");
  console.log(JSON.stringify(data, null, 2));
} else if (command === "create") {
  const base = siteUrl();
  if (!base) {
    console.error(".env.local içinde NEXT_PUBLIC_SITE_URL bulunamadı.");
    process.exit(1);
  }

  const url = `${base}/api/natal/callback`;
  console.log(`Abonelik oluşturuluyor:\n  olay : ${EVENT}\n  adres: ${url}\n`);

  const data = await call("POST", "", { event: EVENT, url });

  console.log("Oluşturuldu:");
  console.log(JSON.stringify(data, null, 2));

  if (data?.token) {
    console.log(
      "\n" +
        "══════════════════════════════════════════════════════════════\n" +
        " WEBHOOK TOKEN — Shopier bunu BİR DAHA GÖSTERMEZ\n" +
        "══════════════════════════════════════════════════════════════\n\n" +
        `  SHOPIER_WEBHOOK_TOKEN=${data.token}\n\n` +
        " Bu satırı .env.local dosyasına ve Netlify ortam değişkenlerine\n" +
        " yapıştır. Kaybolursa aboneliği silip yeniden kurman gerekir.\n" +
        "══════════════════════════════════════════════════════════════",
    );
  }
} else if (command === "delete") {
  const id = process.argv[3];
  if (!id) {
    console.error("Kullanım: node scripts/shopier-webhook.mjs delete <abonelik-id>");
    process.exit(1);
  }
  await call("DELETE", `/${id}`);
  console.log(`Abonelik silindi: ${id}`);
} else {
  console.error(`Bilinmeyen komut: ${command}\nGeçerli: list | create | delete <id>`);
  process.exit(1);
}
