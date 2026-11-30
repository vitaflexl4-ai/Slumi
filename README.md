# SLUMI

SLUMI is a private financial-management app. The current web client uses Supabase Auth and Postgres; the database is the source of truth. Excel is intended as an export/backup, not a live database.

## Current implementation status

The tracked app currently includes sign-in, password recovery, Home, Ledger, Budgets, Goals, Setup, and Faith screens. The web client does **not** currently include public sign-up, an invitation flow, welcome emails, or the planned Excel export. The two initial users are provisioned privately through Supabase.

The Supabase schema and Edge Function are source files only. Their presence in GitHub does not mean they have been applied to a live project, deployed, or tested there.

## Local setup

Requirements: Node.js 22 or newer.

1. Create a Supabase project.
2. Run the migrations in order in the Supabase SQL editor:
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_ranks.sql`
   - `supabase/migrations/0003_faith.sql`
3. Create the two user accounts in Supabase Authentication. Keep public sign-ups disabled. Then adapt and run the setup SQL block in section 7 of `0001_init.sql` to create their profiles and shared space.
4. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. These public values must also be configured in the Cloudflare Pages build environment.
5. Install and run:
   ```bash
   npm ci
   npm run dev
   ```
6. To create the Cloudflare Pages static export:
   ```bash
   npm run build
   ```
   The generated static site is in `out/`. Configure Cloudflare Pages to use `npm run build` and output directory `out`.

## Important setup gaps

- The Faith migration creates the category table, but the current verse seed file does not create the category rows it references. Do not run `supabase/seed_verses_web.sql` until that seed dependency and the translation labels have been corrected and verified.
- The achievement-email Edge Function requires server-side Supabase and Resend secrets plus webhook/scheduler configuration. Do not put these secrets in browser environment variables or commit them. Deployment and delivery have not been verified by this repository.
- The financial calculation, rank progression, row-level-security, and email retry requirements still need automated tests against a real Supabase project before production use.

## Security

- Never commit `.env` files or credentials. Only the public Supabase URL and anon key belong in `NEXT_PUBLIC_*` variables.
- Never expose the Supabase service-role key in the browser.
- Keep personal and shared financial data separated by database permissions, not merely by UI filters.
- Do not deploy or change production data until migrations and critical financial/security tests have been reviewed.
