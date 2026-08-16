import { indexNowKey, publicSiteUrl } from "@/lib/config/env";

// IndexNow ping (Bing, Yandex, Seznam, Naver — not Google).
//
// Search engines normally discover new content on their own schedule. IndexNow
// lets us tell them the moment a page changes, which matters here because the
// daily horoscope pages are only relevant for 24 hours: being crawled two days
// late is the same as not being crawled.

const base = publicSiteUrl.replace(/\/$/, "");

export const indexNowEnabled = indexNowKey.length > 0;

export async function submitUrlsToIndexNow(paths: string[]): Promise<boolean> {
  if (!indexNowEnabled || paths.length === 0) return false;

  const host = new URL(base).host;

  try {
    const response = await fetch("https://api.indexnow.org/IndexNow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        host,
        key: indexNowKey,
        // The key file lives at a fixed path rather than the root-level
        // <key>.txt, so the location has to be stated explicitly.
        keyLocation: `${base}/indexnow-key.txt`,
        // IndexNow accepts up to 10,000 URLs per request.
        urlList: paths.slice(0, 10000).map((path) => (path.startsWith("http") ? path : `${base}${path}`)),
      }),
      signal: AbortSignal.timeout(15_000),
    });

    // 200 and 202 both mean accepted.
    if (!response.ok && response.status !== 202) {
      console.warn("indexnow submit rejected", {
        scope: "lib_seo_indexnow",
        status: response.status,
      });
      return false;
    }

    return true;
  } catch (error) {
    console.warn("indexnow submit failed", {
      scope: "lib_seo_indexnow",
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return false;
  }
}
