-- Social distribution queue for the Astrova growth engine.
--
-- Run this once in Supabase → SQL Editor. Everything below is idempotent, so
-- re-running it is safe.
--
-- Only the service role touches these tables (the planner and publisher run in
-- server-side cron routes), so RLS is enabled with NO policies: that denies
-- anon and authenticated roles entirely while the service role bypasses RLS.

create table if not exists public.social_posts (
  id            uuid primary key default gen_random_uuid(),

  -- Where it goes and what it is.
  platform      text not null check (platform in ('x', 'reddit', 'instagram', 'telegram', 'webhook')),
  kind          text not null check (kind in ('daily_horoscope', 'compatibility', 'tip', 'weekly_roundup')),
  zodiac_sign   text,
  date_key      text not null,

  -- Idempotency: the planner computes a stable key so re-running it on the
  -- same day can never create duplicate posts.
  dedupe_key    text not null unique,

  -- Content.
  body          text not null,
  link_url      text,
  media_url     text,
  media_kind    text not null default 'none' check (media_kind in ('none', 'image', 'video')),
  title         text,

  -- Scheduling + lifecycle.
  scheduled_at  timestamptz not null,
  status        text not null default 'draft'
                check (status in ('draft', 'approved', 'publishing', 'published', 'failed', 'skipped')),
  attempts      int not null default 0,
  last_error    text,
  external_id   text,
  external_url  text,
  published_at  timestamptz,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists social_posts_due_idx
  on public.social_posts (status, scheduled_at);

create index if not exists social_posts_date_idx
  on public.social_posts (date_key desc, platform);

alter table public.social_posts enable row level security;

-- Keep updated_at honest.
create or replace function public.touch_social_posts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists social_posts_touch_updated_at on public.social_posts;
create trigger social_posts_touch_updated_at
  before update on public.social_posts
  for each row execute function public.touch_social_posts_updated_at();

-- Claims up to p_limit due posts and flips them to 'publishing' atomically, so
-- two overlapping cron invocations can never publish the same row twice.
create or replace function public.claim_due_social_posts(p_limit int default 5)
returns setof public.social_posts
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with due as (
    select id
    from public.social_posts
    where status = 'approved'
      and scheduled_at <= now()
      and attempts < 3
    order by scheduled_at
    limit p_limit
    for update skip locked
  )
  update public.social_posts sp
  set status = 'publishing',
      attempts = sp.attempts + 1
  from due
  where sp.id = due.id
  returning sp.*;
end;
$$;

revoke all on function public.claim_due_social_posts(int) from public, anon, authenticated;
