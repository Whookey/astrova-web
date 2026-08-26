import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isMissingTableError } from "@/lib/api/db-errors";
import { ORDER_STATUSES, type NatalOrder, type OrderStatus } from "./types";

// Order records for the admin screen.
//
// Service-role only, like the table itself: an order row carries an address
// plus a birth date, time and city, which together identify a person. It never
// leaves the server. Shapes and labels live in ./types so the client table can
// import them without pulling this file's server dependencies with it.

export { ORDER_STATUSES, orderStatusTr } from "./types";
export type { NatalOrder, OrderStatus } from "./types";

type OrderRow = {
  id: string;
  reference_code: string;
  email: string;
  birth_date: string;
  birth_time: string | null;
  birth_city: string;
  has_birth_time: boolean;
  sun_sign: string | null;
  moon_sign: string | null;
  rising_sign: string | null;
  status: string;
  amount: number | null;
  currency: string;
  note: string | null;
  created_at: string;
};

function mapOrder(row: OrderRow): NatalOrder {
  return {
    id: row.id,
    referenceCode: row.reference_code,
    email: row.email,
    birthDate: row.birth_date,
    birthTime: row.birth_time,
    birthCity: row.birth_city,
    hasBirthTime: row.has_birth_time,
    sunSign: row.sun_sign,
    moonSign: row.moon_sign,
    risingSign: row.rising_sign,
    status: (ORDER_STATUSES as readonly string[]).includes(row.status)
      ? (row.status as OrderStatus)
      : "pending",
    amount: row.amount,
    currency: row.currency,
    note: row.note,
    createdAt: row.created_at,
  };
}

export type OrdersView = {
  orders: NatalOrder[];
  counts: Record<OrderStatus, number>;
  /** True when the migration has not been applied — the screen says so rather than looking empty. */
  tableMissing: boolean;
};

export async function listOrders(limit = 100): Promise<OrdersView> {
  const empty: Record<OrderStatus, number> = {
    pending: 0,
    paid: 0,
    delivered: 0,
    cancelled: 0,
  };

  const admin = createAdminSupabaseClient();
  if (!admin) return { orders: [], counts: empty, tableMissing: false };

  const { data, error } = await admin
    .from("natal_orders")
    .select(
      "id,reference_code,email,birth_date,birth_time,birth_city,has_birth_time,sun_sign,moon_sign,rising_sign,status,amount,currency,note,created_at",
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (isMissingTableError(error)) {
      return { orders: [], counts: empty, tableMissing: true };
    }
    console.error("listOrders failed", { scope: "lib_orders", error: error.message });
    return { orders: [], counts: empty, tableMissing: false };
  }

  const orders = (data ?? []).map((row) => mapOrder(row as OrderRow));
  const counts = { ...empty };
  for (const order of orders) counts[order.status] += 1;

  return { orders, counts, tableMissing: false };
}
