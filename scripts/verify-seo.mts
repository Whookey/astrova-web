// Arama motorunun gordugu iki sessiz kural.
//
// Ikisi de bozuldugunda hicbir yerde hata vermiyor: build gecer, sayfa acilir,
// testler yesil kalir. Yalnizca Search Console'da haftalar sonra gorunurler.
//
// 1. SOFT 404. generateStaticParams butun gecerli parametreleri sayan bir
//    rotada dynamicParams acik kalirsa (varsayilan: acik), Next listede
//    olmayan bir parametreyi istek aninda uretmeye calisiyor. Sayfa notFound()
//    cagirsa bile yanit 200 donuyordu; /zodiac/olmayan-birsey adresi 200 ile
//    Aslan burcu icerigini veriyordu, yani sinirsiz sayida adres ayni metni
//    dondurebiliyordu. Google bunu "soft 404" ve yinelenen icerik olarak
//    sayiyor, AdSense incelemesi de otomatik uretilmis sayfa olarak.
//
// 2. PAYLASIM GORSELI. withPublicMetadata her sayfaya bir og:image adresi
//    yaziyor. O adres bir sure boyunca /opengraph-image idi ve karsiliginda
//    dosya yoktu: sitedeki her baglanti WhatsApp, Instagram ve X'te gorselsiz
//    bir kart olarak aciliyordu. Etiketin var olmasi yetmiyor, isaret ettigi
//    yerin de var olmasi gerekiyor.
//
// Calistirmak icin:  npm run verify:seo

import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { withPublicMetadata } from "../lib/seo/public-seo.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** app/ altindaki butun page.tsx dosyalarini toplar. */
function pageFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) pageFiles(full, found);
    else if (entry.name === "page.tsx") found.push(full);
  }
  return found;
}

test("her dinamik rota ya butun parametrelerini sayar ya da dynamicParams'i kapatir", () => {
  const eksik: string[] = [];

  for (const file of pageFiles(join(ROOT, "app"))) {
    const src = readFileSync(file, "utf8");
    // Yalnizca parametrelerini tam sayan rotalar: generateStaticParams yazan
    // her sayfa, listesinin disinda gecerli bir adres olmadigini soyluyor.
    if (!src.includes("generateStaticParams")) continue;
    if (/export const dynamicParams\s*=\s*false/.test(src)) continue;
    eksik.push(relative(ROOT, file).split(sep).join("/"));
  }

  assert.deepEqual(
    eksik,
    [],
    "Bu sayfalar generateStaticParams ile butun parametrelerini sayiyor ama " +
      "dynamicParams kapali degil; listede olmayan her adres 200 donerek soft " +
      "404 uretir:\n  " + eksik.join("\n  "),
  );
});

test("varsayilan paylasim gorselinin adresi bir dosyaya karsilik geliyor", () => {
  const meta = withPublicMetadata({
    pathname: "/ornek",
    title: "Ornek",
    description: "Ornek aciklama",
  });

  const ogImages = meta.openGraph?.images;
  assert.ok(Array.isArray(ogImages) && ogImages.length > 0, "og:image yazilmamis");
  assert.equal(ogImages[0], "/opengraph-image");

  const twImages = (meta.twitter as { images?: unknown })?.images;
  assert.ok(Array.isArray(twImages) && twImages.length > 0, "twitter:image yazilmamis");

  // Adresi ureten dosya. Yoksa etiket 404'e isaret ediyor demektir ve bunu
  // yalnizca bir paylasim onizlemesine bakarak fark edebilirdik.
  assert.ok(
    existsSync(join(ROOT, "app", "opengraph-image.tsx")),
    "app/opengraph-image.tsx yok: og:image /opengraph-image diyor ama o adres 404 doner",
  );
});

test("noindex istenen sayfa gercekten noindex aliyor", () => {
  const meta = withPublicMetadata({
    pathname: "/raporumu-bul",
    title: "Raporumu bul",
    description: "Siparis numarasi ile rapor arama",
    noindex: true,
  });

  assert.deepEqual(meta.robots, { index: false, follow: true });
});

test("marka adiyla baslayan baslik sablonu ikinci kez eklemiyor", () => {
  const withBrand = withPublicMetadata({
    pathname: "/",
    title: "Astrova — Dogum haritani ucretsiz cikar",
    description: "x",
  });
  assert.deepEqual(withBrand.title, { absolute: "Astrova — Dogum haritani ucretsiz cikar" });

  const withoutBrand = withPublicMetadata({
    pathname: "/dogum-haritasi",
    title: "Dogum Haritasi Hesaplama",
    description: "x",
  });
  assert.equal(withoutBrand.title, "Dogum Haritasi Hesaplama");
});
