import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { getAdminUsers } from "@/lib/admin/queries";

export async function GET(request: Request) {
  const admin = await verifyAdminApiAccess("moderator");
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(0, Number(searchParams.get("page") ?? "0"));
  const q = searchParams.get("q") ?? "";
  const filter = (searchParams.get("filter") ?? "all") as "all" | "banned" | "verified";

  const { users, total } = await getAdminUsers(page, 25, q, filter);

  return NextResponse.json({ success: true, data: { users, total }, error: null });
}
