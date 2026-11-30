# SLUMI — build brief

## What exists in this repository
- `app/` and `components/` — Next.js client app with Home, Ledger, Budgets, Goals, Setup, and Faith screens.
- `supabase/migrations/0001_init.sql` — initial schema, Row Level Security, audit log, and `safe_to_spend()`.
- `supabase/migrations/0002_ranks.sql` — nine ranks per goal, achievements, email notification logs, rank trigger, and retry queue.
- `supabase/migrations/0003_faith.sql` — Faith categories, verses, favorites, views, and Financial Foundation tables.
- `supabase/migrations/0004_harden_contributions.sql` — contribution guard hardening; not yet applied or integration-tested.
- `supabase/functions/send-achievement-emails/index.ts` — Supabase Edge Function source using Resend. Its presence does not prove deployment or successful delivery.
- `supabase/seed_verses_web.sql` — current WEB verse seed draft; it references category IDs not inserted by the migration and must not be run until fixed.
- `lib/money.ts`, `lib/ranks.ts`, and `lib/useSpace.ts` — client-side helpers and shared-space context.
- The current app has sign-in and password recovery. Public sign-up, invitation flow, welcome emails, and Excel export are not implemented in the tracked source.

## Build and backend
Next.js + TypeScript + Supabase Auth and Postgres, deployed as a static export on Cloudflare Pages.

1. Create a disposable Supabase development project first. Review and run migrations `0001_init.sql` through `0004_harden_contributions.sql` in order. The SQL is source code, not evidence that the live schema has been applied or tested.
2. Create the initial two user accounts privately in Supabase Auth, keep public sign-ups disabled, and adapt the setup SQL block in section 7 of `0001_init.sql` to create their profiles and shared space.
3. Continue from the existing Next.js app. Read and write through Supabase with the logged-in user's session; never expose the service-role key in the browser. Preserve the existing Supabase/Postgres backend structure.
4. Goals screen: nine-rank ladder, progress bar, signed contribution entries, achievement history, and per-recipient email status. Preserve contribution history; use new correction entries rather than editing old entries.
5. Settings: each user saves their own email into `notification_recipients`; exchange rate into `exchange_rates`.
6. Deploy the Edge Function only after reviewing and testing the function, database trigger, recipient permissions, and retry behavior. Server-side secrets include `RESEND_API_KEY`, `MAIL_FROM`, and `WEBHOOK_SECRET`.
7. **Excel workbook:** implement an export/backup workbook with the ten intended sheets: Users, Income, Expenses, Budgets, Savings Goals, Savings Contributions, Rank Progression, Achievement History, Email Notification Logs, Settings.

## Excel decision
Supabase/Postgres remains the system of record. Excel is a backup/export format. Do not introduce live two-way Excel synchronization or replace the backend without explicit owner approval.

## Tests to write and pass before calling it done
- Rank thresholds: 4.99% = Seed, 5% = Starter, … 100% = Goal Keeper; per-goal independence.
- Deposit crossing several ranks creates one achievement per rank, once.
- Withdraw below a threshold lowers `current_rank`; re-climbing creates no duplicate achievement or email.
- Balance cannot go below zero, including concurrent withdrawals and updates; expenses never change a goal balance.
- Two users: each gets one email row per achievement; failing one recipient retries only that row.
- RLS: a user cannot read the partner's personal rows, income, goals, or contributions.
- HTG/USD: stored rates are never rewritten; missing rate shows incomplete, not a guessed amount.
- Safe-to-spend: snapshots, confirmed versus expected income, same-day entries, obligations, savings commitments, missing rates, and month boundaries.

## Honest limits
A GitHub frontend build is not a substitute for applying migrations or running integration tests against a disposable Supabase project. Do not claim financial calculations, RLS, rank progression, email delivery, or live data flows work until those checks pass. The Faith verse seed needs category rows and translation labels corrected before use. The current source does not yet implement public sign-up, invitations, welcome emails, or Excel export.
