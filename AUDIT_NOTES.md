# SLUMI source audit — 30 November 2026

This is a source-level review of the files currently committed to the repository. It is not a live Supabase security audit, a penetration test, or proof of production behavior.

## Changes made in this branch

- Added `.env.example` with placeholders only.
- Hardened `.gitignore` for local secrets and generated files.
- Corrected setup, migration, and Cloudflare build documentation.
- Aligned the Node.js declaration and CI runtime to Node.js 22.
- Added migration `0004_harden_contributions.sql` to close a source-level balance-validation gap: the original trigger guarded inserts only, while updates could alter ledger amounts/deletion state without the same guard. The new guard locks the parent goal and validates the prospective balance for inserts and updates.

## Release blockers to resolve before production

1. **Migration verification:** migrations 0001–0004 have not been applied to a disposable Supabase project in this review. Run them in order against a clean test project and resolve all SQL errors before production.
2. **Contribution concurrency:** test simultaneous withdrawals/deposits against the actual PostgreSQL behavior and confirm that a goal balance cannot become negative. The new parent-row lock is intended to serialize balance changes; it has not yet been integration-tested.
3. **Faith library:** `0003_faith.sql` creates `bible_categories` but does not insert the category records referenced by `seed_verses_web.sql`. Do not run that seed until category records are added and the verse text/translation metadata are verified. The desired default is KJV.
4. **RLS and shared-space boundaries:** test with two separate authenticated users. Confirm personal income and personal expenses/goals remain private, shared rows are visible only to members, and neither user can alter the other's contribution history or notification records.
5. **Safe-to-spend:** verify snapshots, received versus expected income, same-day entries, withdrawals, obligations, savings commitments, missing exchange rates, and month boundaries with controlled test data.
6. **Achievement email delivery:** test duplicate prevention, missing recipient addresses, provider failures, retries, and concurrent workers. Do not configure production webhooks or deploy the Edge Function until verified.
7. **Generated static output:** `out/` is a committed historical build artifact and is not the editable source. It is retained in this PR to avoid a broad deletion. Future builds should be generated from source with the Cloudflare build variables present.
8. **Framework lifecycle:** the project still uses Next.js 14.2.15. Assess and plan a supported Next.js upgrade separately; do not combine an unreviewed major-version upgrade with this source-recovery work.

## Product rules to preserve

- Supabase/Postgres remains the system of record; Excel is export/backup, not a replacement backend.
- Expected income is never counted as received income.
- Missing exchange rates must make affected estimates incomplete, never guessed.
- Personal and shared financial records must remain distinct and protected server-side by RLS.
- No production deployment, live database migration, or secrets change is authorized by this branch.
