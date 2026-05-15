import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { getAdminPosts } from "@/lib/admin/queries";

export async function GET(request: Request) {
  const admin = await verifyAdminApiAccess("moderator");
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(0, Number(searchParams.get("page") ?? "0"));
  const showDeleted = searchParams.get("showDeleted") === "true";

  const { posts, total } = await getAdminPosts(page, 25, showDeleted);

  return NextResponse.json({ success: true, data: { posts, total }, error: null });
}
