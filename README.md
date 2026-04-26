# Astrova Web

`astrova-web` is the standalone Next.js community client for Astrova. It is intentionally isolated from the Flutter app while reusing the same Supabase backend, auth project, database tables, and storage buckets.

## Why Next.js

This project uses Next.js App Router with TypeScript because it is the safest fit for Astrova's web expansion:

- isolated inside `astrova-web`
- server-rendered pages for public feed and profiles
- straightforward Supabase session support
- production-ready routing without moving the mobile app

## Required Environment Variables

Copy `.env.example` to `.env.local` and fill in the public client values for the existing Astrova Supabase project:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SITE_URL=https://astro-va.com
NEXT_PUBLIC_APP_DOWNLOAD_URL=https://example.com/astrova-mobile
NEXT_PUBLIC_DEFAULT_LOCALE=tr
NEXT_PUBLIC_GA_MEASUREMENT_ID=
NEXT_PUBLIC_CLARITY_PROJECT_ID=
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
NEXT_PUBLIC_BING_SITE_VERIFICATION=
NEXT_PUBLIC_ENABLE_ADS=false
NEXT_PUBLIC_ADSENSE_CLIENT_ID=
NEXT_PUBLIC_ADS_TXT=
NEXT_PUBLIC_ENABLE_AFFILIATE=false
NEXT_PUBLIC_AFFILIATE_LINK_1=
NEXT_PUBLIC_AFFILIATE_LINK_2=
NEXT_PUBLIC_SENTRY_DSN=
NEWSLETTER_WEBHOOK_URL=
NEWSLETTER_API_KEY=
```

Notes:

- Do not place `SUPABASE_SERVICE_ROLE_KEY` in this web app.
- Do not place database passwords in this web app.
- The login screen can use Astrova's existing `auth-login` Edge Function when the public env values are present.
- Password reset and email redirect URLs should be added in Supabase before production launch.
- `NEXT_PUBLIC_APP_DOWNLOAD_URL` is optional. Leave it empty if you do not have a real mobile download or waitlist link yet.
- `NEWSLETTER_WEBHOOK_URL` is optional. If missing, newsletter signup endpoint returns a clear "not configured" response.
- For Netlify production deploys, add the same values in `Site configuration > Environment variables`. `.env.local` is not uploaded from this repo.

## Database Migrations

If you pull the latest web changes, apply the new migrations before release:

- `supabase/migrations/202604261230_analysis_notifications_hardening.sql`
- `supabase/migrations/202604261300_analysis_type_for_premium.sql`

## Available Routes

- `/`
- `/tr`
- `/en`
- `/tr/zodiac/...`
- `/en/zodiac/...`
- `/tr/horoscope/daily/...`
- `/en/horoscope/daily/...`
- `/tr/compatibility/.../...`
- `/en/compatibility/.../...`
- `/tr/glossary`
- `/en/glossary`
- `/login`
- `/register`
- `/explore`
- `/notifications`
- `/settings/profile`
- `/p/[postId]`
- `/u/[username]`

`/u/[username]` is used instead of `/[username]` to avoid route collisions with fixed pages like `/login` and `/explore`.

## Scripts

```bash
npm run dev
npm run lint
npm run typecheck
npm run build
```

## Current Scope

This foundation includes:

- Astrova theme tokens and responsive shell
- shared Supabase browser/server clients
- honest empty and auth-required states
- real public feed/profile/post queries when env is configured
- shared home feed pagination and real post creation through the same `posts` table and `posts` storage bucket used by mobile
- real auth wiring for login and registration against the shared backend
- notifications, reporting, blocking, likes, comments, and follows using the shared backend records
- production-oriented metadata, protected-route noindex rules, and responsive desktop/mobile navigation

This foundation intentionally does not add fake posts, fake users, or a second backend.
