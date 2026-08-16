-- Email list.
--
-- The one asset on the site that does not depend on Google's ranking or a
-- social platform's reach: whatever gets sold later, it gets sold to this list.

create table if not exists public.newsletter_subscribers (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  -- Which page the address came from, so we can tell what actually converts.
  source        text not null default 'unknown',
  -- Optional context captured at signup, e.g. the visitor's sun sign, so the
  -- daily mail can be personalised without asking again.
  zodiac_sign   text,
  confirmed_at  timestamptz,
  unsubscribed_at timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists newsletter_subscribers_source_idx
  on public.newsletter_subscribers (source, created_at desc);

-- Service-role only: RLS on, no policies. The signup endpoint writes with the
-- service key, so the address list can never be read from the browser.
alter table public.newsletter_subscribers enable row level security;
