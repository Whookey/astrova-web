-- Detailed natal report orders.
--
-- Checkout is hosted elsewhere (Shopier, Gumroad, …) and we never touch card
-- data. What that model cannot carry is the birth data: a payment notification
-- tells the seller an amount and an address, not whose chart to write. So the
-- order is recorded here first and the buyer carries a short reference code to
-- the checkout, which is what ties a payment back to a chart.
--
-- Rows are created before payment on purpose. A 'pending' row that never
-- becomes 'paid' is an abandoned checkout, and knowing how many of those there
-- are is the difference between "nobody wants this" and "the checkout is
-- broken".

create table if not exists public.natal_orders (
  id              uuid primary key default gen_random_uuid(),

  -- Short, human-readable, spoken over the phone if need be. Unique so it can
  -- be pasted into a checkout note and looked up unambiguously afterwards.
  reference_code  text not null unique,

  email           text not null,

  -- Birth data, kept so the report can be written without asking again.
  birth_date      date not null,
  birth_time      time,
  birth_city      text not null,
  has_birth_time  boolean not null default true,

  -- Denormalised headline placements. Lets the seller see at a glance what they
  -- are writing about without recomputing the chart.
  sun_sign        text,
  moon_sign       text,
  rising_sign     text,

  -- pending → paid → delivered. Advanced by hand until a provider webhook
  -- exists; the check constraint keeps typos out of that manual step.
  status          text not null default 'pending'
                  check (status in ('pending', 'paid', 'delivered', 'cancelled')),

  amount          numeric(10, 2),
  currency        text not null default 'TRY',

  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists natal_orders_status_idx
  on public.natal_orders (status, created_at desc);

create index if not exists natal_orders_email_idx
  on public.natal_orders (email, created_at desc);

-- Service-role only: RLS on, no policies. Orders carry an address and a birth
-- date and time — enough to identify someone — so the browser must never be
-- able to read this table, not even the buyer's own row.
alter table public.natal_orders enable row level security;
