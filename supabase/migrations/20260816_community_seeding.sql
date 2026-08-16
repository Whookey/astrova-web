-- Community seeding: official editorial accounts + a small set of persona
-- accounts that post astrology content so a brand-new feed is not empty.
--
-- Two things this migration provides:
--   1. profiles.is_official — drives the "resmi hesap" badge in the UI. Editorial
--      accounts are labelled so a visitor can tell curated content from a real
--      member's post. Without a visible marker the feed would be misleading.
--   2. seed_log — idempotency for the generator. Post bodies are generated
--      deterministically from (date, slot), so re-running the job on the same
--      day must not duplicate anything.

alter table public.profiles
  add column if not exists is_official boolean not null default false;

create table if not exists public.seed_log (
  dedupe_key  text primary key,
  post_id     uuid,
  comment_id  uuid,
  date_key    text not null,
  created_at  timestamptz not null default now()
);

create index if not exists seed_log_date_idx on public.seed_log (date_key desc);

-- Service-role only, exactly like social_posts: RLS on, no policies at all, so
-- the table is unreachable from the browser by construction.
alter table public.seed_log enable row level security;
