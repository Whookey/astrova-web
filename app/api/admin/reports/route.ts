import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { getAdminReports } from "@/lib/admin/queries";

export async function GET(request: Request) {
  const admin = await verifyAdminApiAccess("moderator");
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "open";
  const page = Math.max(0, Number(searchParams.get("page") ?? "0"));

  const { reports, total } = await getAdminReports(page, 20, status);

  return NextResponse.json({ success: true, data: { reports, total }, error: null });
}
