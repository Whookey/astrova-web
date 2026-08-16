import type { Metadata } from "next";
import { OrdersManager } from "@/components/admin/orders-manager";
import { requireAdminAccess } from "@/lib/admin/guards";
import {
  natalReportCurrency,
  natalReportEnabled,
  natalReportPrice,
  orderNotifyEmail,
} from "@/lib/config/env";
import { listOrders } from "@/lib/orders/queries";
import { orderStatusTr } from "@/lib/orders/types";

export const metadata: Metadata = {
  title: "Rapor Siparişleri",
  robots: { index: false, follow: false },
};

export default async function AdminOrdersPage() {
  await requireAdminAccess("admin");

  const { orders, counts, tableMissing } = await listOrders(200);

  return (
    <div className="admin-stack">
      <header className="admin-page-head">
        <h1 className="admin-title">Rapor Siparişleri</h1>
        <p className="admin-muted">
          Detaylı doğum haritası raporu siparişleri. Ödeme barındırılan sağlayıcıda alınır;
          ödendiğini sağlayıcının panelinden doğrulayıp burada işaretlersin.
        </p>
      </header>

      <section className="admin-card">
        <h2 className="admin-card__title">Satış durumu</h2>
        <div className="admin-status-grid">
          <div className="admin-status">
            <span className="admin-muted">Satış</span>
            <strong>{natalReportEnabled ? "Açık" : "Kapalı"}</strong>
          </div>
          <div className="admin-status">
            <span className="admin-muted">Fiyat</span>
            <strong>
              {natalReportPrice} {natalReportCurrency}
            </strong>
          </div>
          <div className="admin-status">
            <span className="admin-muted">Sipariş bildirimi</span>
            <strong>{orderNotifyEmail ? "Açık" : "Yok"}</strong>
          </div>
          {(["pending", "paid", "delivered", "cancelled"] as const).map((status) => (
            <div key={status} className="admin-status">
              <span className="admin-muted">{orderStatusTr[status]}</span>
              <strong>{counts[status]}</strong>
            </div>
          ))}
        </div>

        {!natalReportEnabled ? (
          <p className="admin-muted" style={{ marginTop: 12 }}>
            Satış kapalı: <code>NATAL_REPORT_CHECKOUT_URL</code> tanımlı değil. Sayfada ürün ve
            fiyat görünür, satın alma butonu görünmez.
          </p>
        ) : null}

        {natalReportEnabled && !orderNotifyEmail ? (
          <p className="admin-muted" style={{ marginTop: 12 }}>
            Uyarı: <code>ORDER_NOTIFY_EMAIL</code> tanımlı değil. Siparişler bu ekranda
            görünür ama e-posta bildirimi gitmez.
          </p>
        ) : null}

        {tableMissing ? (
          <p className="admin-muted" style={{ marginTop: 12 }}>
            <code>natal_orders</code> tablosu yok — 20260817_natal_orders.sql migration&apos;ı
            çalıştırılmalı.
          </p>
        ) : null}
      </section>

      <OrdersManager initialOrders={orders} />
    </div>
  );
}
