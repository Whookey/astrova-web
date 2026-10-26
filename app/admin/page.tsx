import type { Metadata } from "next";
import { AdminGiris } from "@/components/admin/admin-giris";
import { AdminPanel } from "@/components/admin/admin-panel";
import { adminOturumuVar } from "@/lib/admin/oturum";

// Satıcının paneli. Route grubunun dışında: sitenin başlığı ve menüsü yok,
// arama motorlarına kapalı.

export const metadata: Metadata = {
  title: "Astrova Yönetim",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminPage() {
  const girildi = await adminOturumuVar();
  return <main className="admin-sayfa">{girildi ? <AdminPanel /> : <AdminGiris />}</main>;
}
