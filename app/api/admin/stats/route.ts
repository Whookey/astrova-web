import { NextResponse } from "next/server";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { getAdminStats } from "@/lib/admin/queries";

export async function GET() {
  const admin = await verifyAdminApiAccess("moderator");
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const stats = await getAdminStats();
  return NextResponse.json({ success: true, data: stats, error: null });
}
