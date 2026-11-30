# SLUMI — project instructions

## Product and working rules
- Product name: SLUMI. Keep this repository private.
- Work in small, reviewable changes. Explain the plan before editing.
- Do not deploy to production, change repository visibility, alter secrets, or make destructive data changes.
- Never commit .env files, credentials, API keys, service-role keys, tokens, private financial data, or real user records.
- Do not claim a feature works unless it has been tested. Report tests actually run and their results.
- Preserve existing behavior unless the task explicitly approves a change.

## Architecture — owner decision
- The existing backend is Supabase Auth + Postgres. Postgres is the system of record; Excel is a planned export/backup.
- The owner explicitly instructed that the existing backend structure is to remain as it is. Do not migrate to Excel, add two-way Excel sync, or redesign the backend without explicit approval.
- Authentication must remain separate from financial data storage. Never store passwords in Excel or expose privileged keys in browser code.
- No bank connections in the MVP. Financial entries are manual.
- Keep personal and shared financial records separated by explicit database permissions.

## Financial correctness
- Never count expected income as received income.
- If inputs needed for a safe-to-spend calculation are missing, label the result incomplete rather than inventing a number.
- Keep HTG and USD values distinct; never silently rewrite historical exchange rates.
- Savings goals progress independently. Preserve contribution history; do not erase history to correct a balance.
- Treat financial calculations as high risk: add tests for boundaries, missing data, permissions, and rounding.

## Security and privacy
- Enforce authorization in the database/server, not only in the UI.
- Never expose Supabase service-role credentials or other privileged secrets to the client.
- Avoid logging personal financial details.
- Validate all user input and use least-privilege access.
- Treat the current Supabase migrations as unverified until run and tested against a disposable project.

## Design and accessibility
- Product tone: calm, trustworthy, encouraging, clear, and non-judgmental.
- The approved SLUMI logo direction is a stylish SL monogram in midnight blue and soft gold, without financial bars or chart arrows.
- Build responsive layouts for phone, tablet, and desktop. Provide accessible labels, keyboard support, and clear empty/error/loading states.

## Required workflow for every task
1. Read README.md, BUILD_BRIEF.md, and AUDIT_NOTES.md plus relevant code before changing anything.
2. Summarize the issue, proposed files, risks, and acceptance criteria.
3. Make the smallest coherent change on a feature branch.
4. Run available checks. At minimum run `npm ci` and `npm run build`; run relevant tests if present.
5. Report exact commands, pass/fail results, and any checks not run.
6. Open a pull request; do not merge or deploy without explicit owner approval.
7. Never invent completion, test results, or deployment status.

## Current repository checks
- The package scripts are `dev`, `build`, and `start`; no automated test or lint script is currently defined.
- GitHub Actions installs dependencies and runs the production build.
- Add tests and scripts deliberately when needed; do not report a nonexistent test suite as passing.
