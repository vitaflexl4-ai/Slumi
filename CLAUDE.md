# SLUMI — Claude project instructions

## Product and working rules
- Product name: SLUMI. Keep this repository private.
- Work in small, reviewable changes. Explain the plan before editing.
- Do not deploy to production, change repository visibility, alter secrets, or make destructive data changes.
- Never commit .env files, credentials, API keys, service-role keys, tokens, private financial data, or real user records.
- Do not claim a feature works unless it has been tested. Report tests actually run and their results.
- Preserve existing behavior unless the task explicitly approves a change.

## Architecture decisions requiring care
- The product owner has stated that the intended financial data backend is an Excel workbook. The current BUILD_BRIEF.md describes Supabase Postgres as the system of record and Excel as export/backup. These conflict.
- Do not silently choose, migrate, remove, or rewrite either architecture. Before implementing backend/data-model changes, report this conflict and ask the product owner to confirm the source of truth.
- Authentication must remain separate from financial data storage. Never store passwords in Excel or expose privileged keys in browser code.
- No bank connections in the MVP. Financial entries are manual.
- Keep personal and shared financial records separated by explicit permissions.

## Financial correctness
- Never count expected income as received income.
- If inputs needed for a safe-to-spend calculation are missing, label the result incomplete rather than inventing a number.
- Keep HTG and USD values distinct; never silently rewrite historical exchange rates.
- Savings goals progress independently. Preserve contribution history; do not erase history to correct a balance.
- Treat all financial calculations as high risk: add tests for boundaries, missing data, permissions, and rounding.

## Security and privacy
- Enforce authorization on the server/database, not only in the UI.
- Never expose Supabase service-role credentials or other privileged secrets to the client.
- Avoid logging personal financial details.
- Validate all user input and use least-privilege access.

## Design and accessibility
- Product tone: calm, trustworthy, encouraging, clear, and non-judgmental.
- The approved SLUMI logo direction is a stylish SL monogram in midnight blue and soft gold, without financial bars or chart arrows.
- Build responsive layouts for phone, tablet, and desktop. Provide accessible labels, keyboard support, and clear empty/error/loading states.

## Required workflow for every task
1. Read README.md and BUILD_BRIEF.md plus relevant code before changing anything.
2. Summarize the issue, proposed files, risks, and acceptance criteria.
3. Make the smallest coherent change on a feature branch.
4. Run available checks. At minimum run `npm ci` and `npm run build`; run relevant tests if present.
5. Report exact commands, pass/fail results, and any checks not run.
6. Open a pull request; do not merge or deploy without explicit owner approval.
7. Never invent completion, test results, or deployment status.

## Current repository checks
- package.json currently defines `dev`, `build`, and `start`; no test or lint script is currently defined.
- Add tests and scripts deliberately when needed; do not report a nonexistent test suite as passing.
