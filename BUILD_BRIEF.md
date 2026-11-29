# SLUMI — build brief for Claude Code

Paste this into a Claude Code session (claude.ai/code, or the Code tab in the Claude iPad app) with a GitHub repo connected.

## What exists
- `pairva_schema.sql` — base schema, Row Level Security, audit log, `safe_to_spend()` (the product was first called PAIRVA; the name is now **SLUMI**, so rename user-facing text).
- `slumi_ranks.sql` — nine ranks per goal, achievements, email notification logs, rank trigger, retry queue.
- `send-achievement-emails.ts` — Supabase Edge Function (Resend) that sends one email per recipient, retrying only failures.
- `pairva.html` — working single-file prototype (local storage only). Use it as the UX reference: tabs Home / Ledger / Budgets / Goals / Setup, dark charcoal + champagne gold, mobile- and iPad-first.

## Build
Next.js + TypeScript + Tailwind, Supabase Auth and Postgres, deployed on Cloudflare Pages.

1. Create a Supabase project. Run `pairva_schema.sql`, then `slumi_ranks.sql`. Turn off public sign-ups, add the two users, run the seed block (section 7 of the first file).
2. Scaffold the app and port the prototype screens, reading and writing only through Supabase with the logged-in user's session (never the service-role key in the browser).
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
Nothing here has been executed. Do not claim it works until the tests above pass against a real Supabase project.
