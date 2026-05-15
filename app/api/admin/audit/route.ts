import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { getAdminAuditLog } from "@/lib/admin/queries";

export async function GET(request: Request) {
  const admin = await verifyAdminApiAccess("admin");
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(0, Number(searchParams.get("page") ?? "0"));

  const { entries, total } = await getAdminAuditLog(page, 50);

  return NextResponse.json({ success: true, data: { entries, total }, error: null });
}
