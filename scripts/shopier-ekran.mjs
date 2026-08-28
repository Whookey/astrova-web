// Canlı siteden ekran görüntüsü alır.
//
// Shopier vitrinindeki kareler ürünün kendisini gösteriyor (gerçek PDF
// sayfaları). Bunlar da onun geldiği yeri gösteriyor: hesaplayıcı ve
// yayınlanmış örnek rapor. Çizilmiş bir "temsili ekran" değil, sitenin
// kendisi — çünkü alıcı ödemeden önce oraya gidecek.
//
//     node scripts/shopier-ekran.mjs [https://astro-va.com]

import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const KOK = dirname(fileURLToPath(import.meta.url));
// Betik astrova-web icinde duruyor cunku Playwright bu projenin gelistirme
// bagimliligi; cikti ise vitrin klasorune yaziliyor.
const CIKTI = join(KOK, "..", "..", "shopier", "kaynak", "ekran");
mkdirSync(CIKTI, { recursive: true });

const SITE = process.argv[2] ?? "https://astro-va.com";

const tarayici = await chromium.launch();
const baglam = await tarayici.newContext({
  viewport: { width: 1100, height: 1100 },
  deviceScaleFactor: 2,
  locale: "tr-TR",
  timezoneId: "Europe/Istanbul",
});
const sayfa = await baglam.newPage();

/** Formu doldurup hesaplattıktan sonra sonucun kendisini karesine alır. */
async function cek(ad, url, hazirla, secici) {
  await sayfa.goto(`${SITE}${url}`, { waitUntil: "networkidle" });
  if (hazirla) await hazirla();
  const hedef = secici ? sayfa.locator(secici).first() : sayfa;
  await hedef.screenshot({ path: join(CIKTI, `${ad}.png`) });
  console.log(`${ad}.png  ←  ${url}`);
}

// Doğum haritası: form doldurulmadan boş bir kutu görünüyor. Vitrinde
// gösterilmesi gereken şey hesaplanmış haritanın kendisi.
await cek(
  "dogum-haritasi",
  "/dogum-haritasi",
  async () => {
    await sayfa.fill("#birthDate", "1994-03-12");
    await sayfa.fill("#birthTime", "07:45");
    await sayfa.selectOption("#city", "İstanbul");
    await sayfa.click("button[type=submit]");
    await sayfa.waitForSelector("#sonuc", { timeout: 20_000 });
    await sayfa.waitForTimeout(1200);
  },
  "#sonuc",
);

await cek(
  "iliski-raporu",
  "/iliski-raporu",
  async () => {
    await sayfa.fill("#synastry-a-date", "1994-03-12");
    await sayfa.fill("#synastry-a-time", "07:45");
    await sayfa.selectOption("#synastry-a-city", "İstanbul");
    await sayfa.fill("#synastry-b-date", "1992-11-11");
    await sayfa.fill("#synastry-b-time", "16:20");
    await sayfa.selectOption("#synastry-b-city", "İzmir");
    await sayfa.click("button[type=submit]");
    await sayfa.waitForSelector("#sonuc", { timeout: 20_000 });
    await sayfa.waitForTimeout(1200);
  },
  "#sonuc",
);

await cek("ornek-rapor", "/ornek-rapor", null, "article");

await tarayici.close();
console.log(`\nhepsi: ${CIKTI}`);
