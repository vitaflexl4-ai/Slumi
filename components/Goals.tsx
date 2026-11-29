'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { RANKS } from '@/lib/ranks';

type Goal = { id: string; name: string; scope: 'personal' | 'shared'; target_amount: number; currency: 'HTG' | 'USD'; current_rank: number };
type Contribution = { goal_id: string; amount: number };
type Ach = { id: string; goal_id: string; rank_index: number; percent: number; amount_saved: number; target_amount: number; currency: string; achieved_at: string; email_notification_logs: { status: string }[] };
const fmt = (n: number, c: string) => `${Number(n).toLocaleString(undefined, { maximumFractionDigits: c === 'USD' ? 2 : 0 })} ${c}`;

export default function Goals() {
  const [space, setSpace] = useState<string | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [contribs, setContribs] = useState<Contribution[]>([]);
  const [achs, setAchs] = useState<Ach[]>([]);
  const [amt, setAmt] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ name: '', target: '', currency: 'HTG', scope: 'personal' });
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const m = await supabase.from('space_members').select('space_id').limit(1).maybeSingle();
    if (!m.data) { setMsg('No shared space found for this account. Run the seed script from the schema file.'); return; }
    setSpace(m.data.space_id as string);
    const [g, c, a] = await Promise.all([
      supabase.from('savings_goals').select('id,name,scope,target_amount,currency,current_rank').is('deleted_at', null).order('created_at'),
      supabase.from('goal_contributions').select('goal_id,amount').is('deleted_at', null),
      supabase.from('achievements').select('id,goal_id,rank_index,percent,amount_saved,target_amount,currency,achieved_at,email_notification_logs(status)').order('achieved_at', { ascending: false }),
    ]);
    setGoals((g.data ?? []) as Goal[]);
    setContribs((c.data ?? []) as Contribution[]);
    setAchs((a.data ?? []) as unknown as Ach[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function addGoal() {
    const target = Number(form.target);
    if (!form.name.trim() || !(target > 0) || !space) { setMsg('Enter a goal name and a target amount.'); return; }
    const { error } = await supabase.from('savings_goals').insert({ space_id: space, name: form.name.trim(), target_amount: target, currency: form.currency, scope: form.scope });
    setMsg(error ? error.message : ''); if (!error) { setForm({ ...form, name: '', target: '' }); await load(); }
  }

  async function contribute(g: Goal, withdraw: boolean) {
    const a = Number(amt[g.id]);
    if (!(a > 0)) { setMsg('Enter an amount.'); return; }
    // Signed rows: deposits positive, withdrawals/corrections negative. The database enforces the rules and
    // creates the rank, achievement and email-log rows in the same transaction.
    const { error } = await supabase.from('goal_contributions').insert({
      goal_id: g.id, amount: withdraw ? -a : a, currency: g.currency, kind: withdraw ? 'withdrawal' : 'deposit',
    });
    setMsg(error ? error.message : ''); if (!error) { setAmt({ ...amt, [g.id]: '' }); await load(); }
  }

  const bal = (id: string) => contribs.filter((c) => c.goal_id === id).reduce((s, c) => s + Number(c.amount), 0);
  const goalName = (id: string) => goals.find((g) => g.id === id)?.name ?? 'Goal';

  return (
    <>
      {msg && <div className="card err">{msg}</div>}
      {goals.map((g) => {
        const b = bal(g.id), pct = (b / Number(g.target_amount)) * 100, r = RANKS[g.current_rank] ?? RANKS[0], nx = RANKS[g.current_rank + 1];
        return (
          <div className="card" key={g.id}>
            <div className="row"><b>{g.name} <span className="mu">· {g.scope === 'shared' ? 'Shared' : 'Personal'}</span></b><b style={{ fontSize: 18 }}>{r.icon} {r.name}</b></div>
            <div className="ladder">{RANKS.map((x, i) => <span key={x.name} title={x.name} style={{ opacity: i <= g.current_rank ? 1 : 0.3 }}>{x.icon}</span>)}</div>
            <div className="bar"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /></div>
            <div>{fmt(b, g.currency)} of {fmt(g.target_amount, g.currency)} · {Math.round(pct * 10) / 10}%</div>
            <div className="mu">{nx ? `Next: ${nx.name} at ${nx.min}%` : 'Top rank reached'}</div>
            <div className="f" style={{ marginTop: 8 }}>
              <input type="number" inputMode="decimal" placeholder={`Amount (${g.currency})`} value={amt[g.id] ?? ''} onChange={(e) => setAmt({ ...amt, [g.id]: e.target.value })} />
              <span />
              <button className="gold" onClick={() => contribute(g, false)}>Add contribution</button>
              <button onClick={() => contribute(g, true)}>Withdraw / correct</button>
            </div>
          </div>
        );
      })}
      {goals.length === 0 && <div className="card mu">No savings goals yet.</div>}

      <h2>Achievement history</h2>
      <div className="card">
        {achs.map((a) => (
          <div className="row" key={a.id}>
            <span>{RANKS[a.rank_index]?.icon} <b>{RANKS[a.rank_index]?.name}</b> · {goalName(a.goal_id)}
              <div className="mu">{a.percent}% · {fmt(a.amount_saved, a.currency)} of {fmt(a.target_amount, a.currency)}</div></span>
            <span className="mu" style={{ textAlign: 'right' }}>{new Date(a.achieved_at).toLocaleString()}<br />Emails: {a.email_notification_logs.map((l) => l.status).join(', ') || '—'}</span>
          </div>
        ))}
        {achs.length === 0 && <span className="mu">No milestones yet. Reach 5% on a goal to earn Starter.</span>}
      </div>

      <h2>New savings goal</h2>
      <div className="card">
        <input placeholder="Goal name (e.g. Emergency fund)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div className="f">
          <input type="number" placeholder="Target" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
          <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}><option>HTG</option><option>USD</option></select>
          <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}><option value="personal">Personal</option><option value="shared">Shared</option></select>
          <button className="gold" onClick={addGoal}>Create goal</button>
        </div>
      </div>
    </>
  );
}
