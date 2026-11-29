// supabase/functions/send-achievement-emails/index.ts   (written, not yet deployed or tested)
// Trigger: (a) Database Webhook on INSERT into email_notification_logs, and
//          (b) a schedule every 5 minutes to retry failures.
// Secrets (supabase secrets set ...): RESEND_API_KEY, MAIL_FROM (a verified sender),
//          WEBHOOK_SECRET. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// The service-role key stays on the server. Recipient addresses are read from the database,
// never from frontend code.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const money = (n: number, cur: string) =>
  `${Number(n).toLocaleString('en-US', { maximumFractionDigits: cur === 'USD' ? 2 : 0 })} ${cur}`;

Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET'))
    return new Response('forbidden', { status: 403 });

  // Claims rows with FOR UPDATE SKIP LOCKED, so two runs never send the same row.
  const { data: logs, error } = await db.rpc('claim_email_logs', { batch: 20 });
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0, failed = 0;
  for (const l of logs ?? []) {
    const { data: a } = await db.from('achievements')
      .select('percent, amount_saved, target_amount, currency, rank_progression(name), savings_goals(name, scope)')
      .eq('id', l.achievement_id).single();
    if (!a) { await db.from('email_notification_logs').update({ status: 'failed', last_error: 'achievement not found' }).eq('id', l.id); failed++; continue; }

    const rank = (a as any).rank_progression.name, goal = (a as any).savings_goals.name;
    const html = `<div style="font-family:Georgia,serif;max-width:480px;margin:auto;color:#17171a">
      <h2 style="color:#9a7a35">Congratulations: ${esc(rank)}</h2>
      <p>Your ${(a as any).savings_goals.scope === 'shared' ? 'shared ' : ''}goal <b>${esc(goal)}</b> just reached the <b>${esc(rank)}</b> rank.</p>
      <p>Progress: <b>${Number(a.percent)}%</b><br>
         Saved: <b>${money(a.amount_saved, a.currency)}</b> of <b>${money(a.target_amount, a.currency)}</b></p>
      <p style="color:#6d695f">SLUMI. Build together. Grow independently.</p></div>`;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': l.id,            // a retry of the same row cannot double-send
      },
      body: JSON.stringify({ from: Deno.env.get('MAIL_FROM'), to: [l.to_email],
                             subject: `${rank} reached: ${goal}`, html }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      await db.from('email_notification_logs')
        .update({ status: 'sent', sent_at: new Date().toISOString(), provider_message_id: body.id, last_error: null })
        .eq('id', l.id);
      sent++;
    } else {
      await db.from('email_notification_logs')   // only THIS recipient's row is marked failed and retried
        .update({ status: 'failed', last_error: JSON.stringify(body).slice(0, 500) }).eq('id', l.id);
      failed++;
    }
  }
  return Response.json({ sent, failed });
});
