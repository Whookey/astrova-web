// tsconfig'deki "@/*" yolunu Node'un kendi çözücüsüne tanıtır.
//
// Node 24 TypeScript'i doğrudan çalıştırabiliyor ama tsconfig'i okumuyor: proje
// içindeki her "@/lib/..." içe aktarımı çözümlenemiyor. Testlerin ürün kodunu
// bir kopya üzerinden değil doğrudan çalıştırabilmesi için gereken tek şey bu.
//
// Kullanımı:  node --import ./scripts/ts-alias.mjs --test scripts/*.mts

import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname } from "node:path";

const ROOT = pathToFileURL(dirname(dirname(fileURLToPath(import.meta.url))) + "/").href;

/** Uzantısız bir yola TypeScript uzantılarını dener. */
function withExtension(url) {
  if (/\.(ts|tsx|mjs|mts|js|json)$/.test(url)) return url;
  for (const extension of [".ts", ".tsx", "/index.ts", ".js"]) {
    const candidate = url + extension;
    try {
      if (existsSync(fileURLToPath(candidate))) return candidate;
    } catch {
      // Geçersiz URL: sıradaki uzantıya bak.
    }
  }
  return url;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(withExtension(new URL(specifier.slice(2), ROOT).href), context);
    }
    // node_modules icindeki dosyalara dokunulmuyor: oradaki paketler kendi
    // uzantilarini zaten dogru yaziyor ve CJS cozucusune file: URL vermek
    // ("./sha2.js" -> tam URL) cozumu bozuyor. Bu hook yalnizca proje
    // kaynagindaki uzantisiz TypeScript ice aktarimlari icin var.
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      return nextResolve(withExtension(new URL(specifier, context.parentURL).href), context);
    }
    return nextResolve(specifier, context);
  },
});
