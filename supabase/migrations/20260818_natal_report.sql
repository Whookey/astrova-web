-- Generated report storage and delivery state.
--
-- The report is written once and kept. Three reasons: the customer can ask for
-- it again and must get the same document rather than a fresh one that reads
-- differently; there has to be a record of what was actually sent; and
-- regenerating costs another model call for no benefit.

alter table public.natal_orders
  add column if not exists report_json        jsonb,
  add column if not exists report_model       text,
  add column if not exists report_generated_at timestamptz,
  -- Why the last generation attempt failed, so a stuck order explains itself
  -- instead of just sitting in 'paid' forever.
  add column if not exists report_error       text,
  add column if not exists report_attempts    integer not null default 0,
  add column if not exists delivered_at       timestamptz,
  -- Unguessable path segment for the customer's own copy of the report. The
  -- order id is a uuid too, but it travels in admin URLs and logs; this one
  -- exists only to be shared with the buyer.
  add column if not exists access_token       text;

create unique index if not exists natal_orders_access_token_idx
  on public.natal_orders (access_token)
  where access_token is not null;

-- 'failed' joins the set: a paid order whose report could not be generated is
-- neither still awaiting payment nor delivered, and collapsing it into either
-- hides the one state that needs a human.
alter table public.natal_orders
  drop constraint if exists natal_orders_status_check;

alter table public.natal_orders
  add constraint natal_orders_status_check
  check (status in ('pending', 'paid', 'delivered', 'cancelled', 'failed'));

-- Finds work for the delivery sweep: paid, no report yet.
create index if not exists natal_orders_awaiting_report_idx
  on public.natal_orders (status, report_generated_at)
  where status = 'paid';
