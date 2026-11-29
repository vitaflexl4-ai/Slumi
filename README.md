# SLUMI
1. Create a Supabase project. Run supabase/migrations/0001_init.sql, then 0002_ranks.sql, then the seed block (section 7 of 0001).
2. Copy .env.example to .env.local and fill in the project URL and anon key.
3. `npm install && npm run dev`
4. Deploy supabase/functions/send-achievement-emails (secrets: RESEND_API_KEY, MAIL_FROM, WEBHOOK_SECRET); add a Database Webhook on INSERT into email_notification_logs and a 5-minute schedule.
See BUILD_BRIEF.md for the remaining screens and the test list.
