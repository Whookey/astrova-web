-- Buyer identity on an order.
--
-- Two unrelated reasons, and either alone would justify the columns.
--
-- Shopier's Payment API requires a name and rejects a form without one, so
-- starting checkout through the API — the only way `platform_order_id` comes
-- back and a payment can be matched to a chart exactly — needs somewhere to
-- keep what the buyer typed.
--
-- And a report about someone reads wrong when it never says who. The generator
-- addresses the reader by name when there is one and stays impersonal when
-- there is not; nothing here is required for the free chart.

alter table public.natal_orders
  add column if not exists buyer_name  text,
  add column if not exists buyer_phone text;

-- Shopier's own order id, kept apart from our reference code.
--
-- `note` held it as free text ("Shopier: 12345"), which is fine to read and
-- useless to query — reconciling a payout against orders meant parsing a
-- sentence. A column can be indexed and, more importantly, made unique: a
-- notification delivered twice cannot create a second paid order.
alter table public.natal_orders
  add column if not exists provider_payment_id text;

create unique index if not exists natal_orders_provider_payment_id_idx
  on public.natal_orders (provider_payment_id)
  where provider_payment_id is not null;
