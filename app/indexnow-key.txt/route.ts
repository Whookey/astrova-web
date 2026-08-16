import { indexNowKey } from "@/lib/config/env";

// Ownership proof for IndexNow: the submitting key must be readable at the
// keyLocation we declare in each submission.
export async function GET() {
  if (!indexNowKey) {
    return new Response("not configured", { status: 404 });
  }

  return new Response(indexNowKey, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
