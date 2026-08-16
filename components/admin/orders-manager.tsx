"use client";

import { useState } from "react";
import {
  ORDER_STATUSES,
  orderStatusTr,
  type NatalOrder,
  type OrderStatus,
} from "@/lib/orders/types";

// Fulfilment queue. Each row is one report someone is waiting for, so the
// columns are the ones you need to actually write it: who, when they were born,
// and the three placements the report opens with.

const BADGE: Record<OrderStatus, string> = {
  pending: "admin-badge--muted",
  paid: "admin-badge--gold",
  delivered: "admin-badge--success",
  cancelled: "admin-badge--danger",
};

// Only forward moves plus cancel: a delivered report cannot become unpaid.
const NEXT_ACTIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["delivered", "cancelled"],
  delivered: [],
  cancelled: ["pending"],
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OrdersManager({ initialOrders }: { initialOrders: NatalOrder[] }) {
  const [orders, setOrders] = useState(initialOrders);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrderStatus | "all">("all");

  async function setStatus(id: string, status: OrderStatus) {
    setBusyId(id);
    setError(null);
    try {
      const response = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = (await response.json()) as { success?: boolean; error?: { message?: string } };
      if (!response.ok || !data.success) {
        setError(data.error?.message ?? "İşlem başarısız.");
        return;
      }
      setOrders((current) =>
        current.map((order) => (order.id === id ? { ...order, status } : order)),
      );
    } catch {
      setError("Bağlantı kurulamadı.");
    } finally {
      setBusyId(null);
    }
  }

  const visible = filter === "all" ? orders : orders.filter((order) => order.status === filter);

  return (
    <div className="admin-stack">
      <div className="admin-card">
        <div className="admin-filter-row">
          <button
            type="button"
            className={`admin-btn admin-btn--xs${filter === "all" ? "" : " admin-btn--ghost"}`}
            onClick={() => setFilter("all")}
          >
            Tümü ({orders.length})
          </button>
          {ORDER_STATUSES.map((status) => {
            const count = orders.filter((order) => order.status === status).length;
            return (
              <button
                key={status}
                type="button"
                className={`admin-btn admin-btn--xs${filter === status ? "" : " admin-btn--ghost"}`}
                onClick={() => setFilter(status)}
              >
                {orderStatusTr[status]} ({count})
              </button>
            );
          })}
        </div>

        {error ? (
          <p className="admin-muted" role="alert" style={{ marginTop: 12 }}>
            {error}
          </p>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <div className="admin-card admin-empty">
          <div className="admin-empty__icon">🧾</div>
          <p className="admin-empty__title">Sipariş yok</p>
          <p className="admin-empty__sub">
            {orders.length === 0
              ? "Henüz kimse detaylı rapor siparişi başlatmadı."
              : "Bu durumda sipariş bulunmuyor."}
          </p>
        </div>
      ) : (
        <div className="admin-card">
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Referans</th>
                  <th>Durum</th>
                  <th>E-posta</th>
                  <th>Doğum</th>
                  <th>Güneş / Ay / Yükselen</th>
                  <th>Tutar</th>
                  <th>Tarih</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.referenceCode}</strong>
                    </td>
                    <td>
                      <span className={`admin-badge ${BADGE[order.status]}`}>
                        {orderStatusTr[order.status]}
                      </span>
                    </td>
                    <td>{order.email}</td>
                    <td>
                      {order.birthDate}
                      {order.hasBirthTime ? ` ${order.birthTime}` : " · saat yok"}
                      <br />
                      <span className="admin-muted">{order.birthCity}</span>
                    </td>
                    <td>
                      {order.sunSign ?? "—"} / {order.moonSign ?? "—"} /{" "}
                      {order.risingSign ?? "—"}
                    </td>
                    <td>
                      {order.amount != null ? `${order.amount} ${order.currency}` : "—"}
                    </td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td>
                      <div className="admin-filter-row">
                        {NEXT_ACTIONS[order.status].map((next) => (
                          <button
                            key={next}
                            type="button"
                            className="admin-btn admin-btn--xs admin-btn--ghost"
                            disabled={busyId === order.id}
                            onClick={() => setStatus(order.id, next)}
                          >
                            {orderStatusTr[next]}
                          </button>
                        ))}
                        {NEXT_ACTIONS[order.status].length === 0 ? (
                          <span className="admin-muted">—</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
