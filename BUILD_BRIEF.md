# SLUMI — build brief for Claude Code

Paste this into a Claude Code session (claude.ai/code, or the Code tab in the Claude iPad app) with a GitHub repo connected.

## What exists in this repository
- `app/` and `components/` — Next.js client app with Home, Ledger, Budgets, Goals, Setup, and Faith screens.
- `supabase/migrations/0001_init.sql` — initial schema, Row Level Security, audit log, and `safe_to_spend()`.
- `supabase/migrations/0002_ranks.sql` — nine ranks per goal, achievements, email notification logs, rank trigger, and retry queue.
- `supabase/migrations/0003_faith.sql` — Faith categories, verses, favorites, views, and Financial Foundation tables.
- `supabase/functions/send-achievement-emails/index.ts` — Supabase Edge Function source using Resend. Its presence does not prove deployment or successful delivery.
- `supabase/seed_verses_web.sql` — current WEB verse seed draft; it currently references category IDs that are not inserted by the migration and must not be run until fixed.
- `lib/money.ts`, `lib/ranks.ts`, and `lib/useSpace.ts` — client-side helpers and shared-space context.
- The current app has sign-in and password recovery. Public sign-up, invitation flow, welcome emails, and Excel export are not implemented in the tracked source.

## Build
Next.js + TypeScript + Tailwind, Supabase Auth and Postgres, deployed on Cloudflare Pages.

1. Create a Supabase project. Run `supabase/migrations/0001_init.sql`, `0002_ranks.sql`, and `0003_faith.sql` in order. Create the two user accounts privately in Supabase Auth, keep public sign-ups disabled, and adapt the setup SQL block in section 7 of `0001_init.sql` to create their profiles and shared space.
2. Continue from the existing Next.js app. Read and write through Supabase with the logged-in user's session; never expose the service-role key in the browser. Preserve the existing Supabase/Postgres backend structure.
3. Goals screen: nine-rank ladder, progress bar, deposit / withdraw / correct (insert signed `goal_contributions` rows; never edit or delete), achievement history from `achievements`, per-recipient email status from `email_notification_logs`.
4. Settings: each user saves their own email into `notification_recipients`; exchange rate into `exchange_rates`.
5. Deploy the Edge Function. Secrets: `RESEND_API_KEY`, `MAIL_FROM` (verified sender), `WEBHOOK_SECRET`. Add a Database Webhook on INSERT to `email_notification_logs` plus a 5-minute schedule for retries, both sending header `x-webhook-secret`.
6. **Excel workbook (decision needed, see below):** add an export function that builds an .xlsx with the ten sheets: Users, Income, Expenses, Budgets, Savings Goals, Savings Contributions, Rank Progression, Achievement History, Email Notification Logs, Settings.

## Excel decision
The spec names Excel as the backend. Concurrent writes to a workbook are the main risk the spec itself warns about, so this brief keeps **Postgres as the system of record** and produces the Excel workbook as a backup and export. A live two-way Excel sync (Microsoft Graph) can be added later if you still want it.

## Tests to write and pass before calling it done
- Rank thresholds: 4.99% = Seed, 5% = Starter, … 100% = Goal Keeper; per-goal independence.
- Deposit crossing several ranks creates one achievement per rank, once.
- Withdraw below a threshold lowers `current_rank`; re-climbing creates no new achievement or email.
- Balance can't go negative; expenses never change a goal balance.
- Two users: each gets one email row per achievement; failing one recipient retries only that row.
- RLS: a user cannot read the partner's personal rows, income, goals or contributions.
- HTG/USD: stored rates are never rewritten; missing rate shows "incomplete", not a number.

## Honest limits
The repository's GitHub CI build is not a substitute for running migrations or the tests above against the intended Supabase project. Do not claim financial calculations, RLS, rank progression, email delivery, or live data flows work until those checks pass. The Faith verse seed also needs its category rows and translation labels corrected before use. The current source does not yet implement public sign-up, invitations, welcome emails, or Excel export.
