// Order shapes and labels, with no server imports.
//
// Kept apart from ./queries on purpose: the admin table is a client component
// and needs the status list and the Turkish labels. Importing those from
// queries.ts would drag createAdminSupabaseClient — and the whole supabase-js
// client — into the browser bundle for the sake of two constants.

export const ORDER_STATUSES = ["pending", "paid", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orderStatusTr: Record<OrderStatus, string> = {
  pending: "Ödeme bekliyor",
  paid: "Ödendi",
  delivered: "Teslim edildi",
  cancelled: "İptal",
};

export type NatalOrder = {
  id: string;
  referenceCode: string;
  email: string;
  birthDate: string;
  birthTime: string | null;
  birthCity: string;
  hasBirthTime: boolean;
  sunSign: string | null;
  moonSign: string | null;
  risingSign: string | null;
  status: OrderStatus;
  amount: number | null;
  currency: string;
  note: string | null;
  createdAt: string;
};
