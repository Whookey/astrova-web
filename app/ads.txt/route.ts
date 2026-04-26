import { publicAdsTxt } from "@/lib/config/env";

export async function GET() {
  const content = publicAdsTxt.trim();
  return new Response(content.length > 0 ? content : "", {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

