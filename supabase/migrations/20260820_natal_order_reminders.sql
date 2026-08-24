-- One-time reminder for abandoned report orders.
--
-- A natal_orders row is written before the buyer leaves for checkout, so a row
-- still 'pending' an hour later is an abandoned checkout — someone who entered
-- their birth data, asked to buy, and did not finish. They are the warmest
-- audience the site has and nothing currently contacts them again.
--
-- The column records that the nudge was sent, not that it worked. It exists so
-- the sweep can find "pending, old enough, not yet reminded" cheaply and so a
-- retry of the sweep can never mail the same person twice — a second reminder
-- converts almost nothing and reads as spam.

alter table public.natal_orders
  add column if not exists reminder_sent_at timestamptz;

-- Drives the sweep's lookup directly: pending rows that have never been
-- reminded, oldest first. Partial, because a delivered order is never a
-- candidate and there is no reason to index one.
create index if not exists natal_orders_reminder_pending_idx
  on public.natal_orders (created_at)
  where status = 'pending' and reminder_sent_at is null;
