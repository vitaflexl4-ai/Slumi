# SLUMI

**Build together. Grow independently.**

SLUMI is a mobile- and iPad-friendly shared financial workspace built with Next.js, React, TypeScript, and Supabase.

## Current application

The source currently includes these authenticated areas:

- Home dashboard
- Ledger
- Budgets
- Savings goals and rank progression
- Faith
- Money and account setup
- Quick-add entry flow

The sign-in screen supports email/password sign-in and password recovery. It does not currently provide a public sign-up or invitation interface. Create and authorize initial users through the Supabase project; keep public sign-ups disabled unless the product owner explicitly changes that decision.

## Requirements

- Node.js 22 or newer is recommended for the current dependency lockfile.
- npm
- A Supabase project

## Local setup

1. Clone the repository and install the locked dependencies:

   ```bash
   npm ci
   ```

2. Copy `.env.example` to `.env.local` and replace the placeholders:

   ```bash
   cp .env.example .env.local
   ```

   Required public build-time variables:

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   These values are used by the browser client. Never put a Supabase service-role key, database password, Resend key, or webhook secret in a `NEXT_PUBLIC_*` variable or commit a real `.env.local` file.

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open the local URL printed by Next.js.

## Supabase database

The migration files are ordered:

1. `supabase/migrations/0001_init.sql`
2. `supabase/migrations/0002_ranks.sql`
3. `supabase/migrations/0003_faith.sql`
4. `supabase/migrations/0004_harden_contributions.sql`
5. `supabase/migrations/0005_restrict_contribution_edits.sql`

**Important:** These SQL files are written source, not proof that the schema has been applied or tested against the production Supabase project. Review them and test them in a separate development project before applying them to production.

Do not run `supabase/seed_verses_web.sql` yet. The Faith migration creates the category table but does not populate the category rows required by that seed. The seed's verse wording/translation labels also need to be reconciled with the intended KJV default before use.

Supabase/Postgres remains the system of record. Excel is intended as an export/backup format, not a replacement live backend.

## Production build and Cloudflare Pages

This project uses Next.js static export configuration. Build with:

```bash
npm ci
npm run build
```

The generated static site is written to `out/`.

For Cloudflare Pages, configure:

- Build command: `npm run build`
- Build output directory: `out`
- Environment variables available during the build:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Because these are public client-side values embedded during the build, setting them only after the build will not configure the generated app. If either value is missing at build time, SLUMI deliberately displays a configuration warning. Do not hide that warning by substituting fake credentials.

The committed `out/` directory is a generated snapshot, not the editable source of truth. Make changes in `app/`, `components/`, `lib/`, and `supabase/`, then rebuild. Generated output is ignored for future commits.

## Achievement email function

The source for the Supabase Edge Function is:

`supabase/functions/send-achievement-emails/index.ts`

It requires server-side configuration such as `RESEND_API_KEY`, `MAIL_FROM`, and `WEBHOOK_SECRET`. Do not deploy it or configure production webhooks until the function, database trigger, recipient permissions, retry behavior, and delivery flow have been reviewed and tested in a non-production project.

## Current limitations

The repository source and a successful frontend build do not by themselves establish that the live product is production-ready. In particular, verify before release:

- Supabase migrations and row-level security against a test project
- Personal versus shared financial-data boundaries
- Safe-to-spend calculations and missing-data behavior
- Savings contribution, withdrawal, and rank edge cases
- Faith category records and translation accuracy
- Achievement email idempotency and recipient-level retries
- Cloudflare build environment and deployed runtime behavior

See [AUDIT_NOTES.md](./AUDIT_NOTES.md) and [BUILD_BRIEF.md](./BUILD_BRIEF.md) for release gates, product rules, and intended test cases.
