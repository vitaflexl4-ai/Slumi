'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useCtx } from '@/lib/useSpace';
import { BibleCard } from '@/components/Bible';
import { fmt, monthStart, sumRep, today } from '@/lib/money';

type View = 'mine' | 'shared' | 'all';
type Rpc = { complete: boolean; missing?: string; days_left: number; funds_entered?: number; income_received_since?: number; spent_since?: number; saved_since?: number; available?: number; committed_obligations?: number; reserved_savings?: number; discretionary?: number };
type D = { inc: any[]; exp: any[]; con: any[]; bud: any[]; obl: any[]; goals: any[]; sp: Rpc; ss: Rpc };
const bad = (e: string): Rpc => ({ complete: false, missing: e, days_left: 1 });

export default function Dashboard() {
  const { space, rep, ready } = useCtx();
  const [view, setView] = useState<View>('mine');
  const [d, setD] = useState<D | null>(null);

  useEffect(() => {
    if (!space) return;
    (async () => {
      const ms = monthStart();
      const [inc, exp, con, bud, obl, goals, sp, ss] = await Promise.all([
        supabase.from('incomes').select('amount,currency,rate_used').eq('status', 'received').gte('received_on', ms).is('deleted_at', null),
        supabase.from('expenses').select('amount,currency,rate_used,scope,category').gte('spent_on', ms).is('deleted_at', null),
        supabase.from('goal_contributions').select('amount,currency,rate_used,savings_goals(scope)').gte('contributed_on', ms).is('deleted_at', null),
        supabase.from('budgets').select('scope,category,limit_amount,currency,rate_used').is('deleted_at', null),
        supabase.from('obligations').select('id,name,amount,currency,due_on,scope').is('paid_at', null).is('deleted_at', null).gte('due_on', today()).order('due_on').limit(5),
        supabase.from('savings_goals').select('id,name,scope,target_amount,currency,current_rank').is('deleted_at', null).limit(3),
        supabase.rpc('safe_to_spend', { p_space: space, p_scope: 'personal', p_report: rep }),
        supabase.rpc('safe_to_spend', { p_space: space, p_scope: 'shared', p_report: rep }),
      ]);
      setD({ inc: inc.data ?? [], exp: exp.data ?? [], con: con.data ?? [], bud: bud.data ?? [], obl: obl.data ?? [], goals: goals.data ?? [],
        sp: sp.error ? bad(sp.error.message) : (sp.data as Rpc), ss: ss.error ? bad(ss.error.message) : (ss.data as Rpc) });
    })();
  }, [space, rep]);

  if (!ready) return null;
  if (!space) return <div className="card err">No shared space found for this account. Run the seed script from the schema file.</div>;
  if (!d) return <div className="card mu">Loading…</div>;

  const inV = (s: string) => view === 'all' || (view === 'mine' && s === 'personal') || (view === 'shared' && s === 'shared');
  const income = view === 'shared' ? { v: 0, m: 0 } : sumRep(d.inc, rep);
  const pe = view === 'shared' ? null : sumRep(d.exp.filter((e) => e.scope === 'personal'), rep);
  const se = view === 'mine' ? null : sumRep(d.exp.filter((e) => e.scope === 'shared'), rep);
  const sav = sumRep(d.con.filter((c) => { const g = Array.isArray(c.savings_goals) ? c.savings_goals[0] : c.savings_goals; return g && inV(g.scope); }), rep);
  const bs = d.bud.filter((b) => inV(b.scope));
  const lim = sumRep(bs.map((b) => ({ amount: b.limit_amount, currency: b.currency, rate_used: b.rate_used })), rep);
  const spent = bs.reduce((s, b) => s + sumRep(d.exp.filter((e) => e.scope === b.scope && (!b.category || e.category === b.category)), rep).v, 0);
  const missing = income.m + (pe?.m ?? 0) + (se?.m ?? 0) + sav.m + lim.m;

  const rs = view === 'mine' ? [d.sp] : view === 'shared' ? [d.ss] : [d.sp, d.ss];
  const incomplete = rs.filter((r) => !r.complete);
  const A = (k: keyof Rpc) => rs.reduce((s, r) => s + Number(r[k] ?? 0), 0);
  const days = rs[0].days_left || 1, disc = A('discretionary');

  return (
    <>
      <div className="seg">{([['mine', 'My Finances'], ['shared', 'Our Shared'], ['all', 'Combined']] as const).map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
      <div className="card">
        <div className="mu">Daily safe-to-spend · an estimate from what you entered, not a bank balance</div>
        {incomplete.length ? (
          <><div className="v wr">Estimate incomplete</div><div className="mu">{incomplete.map((r) => r.missing).join(' · ')}</div></>
        ) : (
          <>
            <div className={`big ${disc <= 0 ? 'err' : ''}`}>{fmt(Math.max(0, disc / days), rep)}</div>
            <div className="mu">per day for {days} day{days > 1 ? 's' : ''} left this month{disc <= 0 ? ' · no discretionary room left' : ''}</div>
            <details><summary>How is this calculated?</summary>
              {([['Funds you entered', A('funds_entered')], ['+ Income received since', A('income_received_since')], ['− Spending since', -A('spent_since')], ['− Savings contributed since', -A('saved_since')], ['= Money available', A('available')], ['− Obligations due this month', -A('committed_obligations')], ['− Savings still to set aside', -A('reserved_savings')], ['= Discretionary', disc], [`÷ ${days} days left`, disc / days]] as [string, number][]).map(([l, v]) => <div className="row" key={l}><span>{l}</span><b>{fmt(v, rep)}</b></div>)}
            </details>
          </>
        )}
      </div>
      <div className="grid">
        {view !== 'shared' && <div className="card"><div className="mu">Income received</div><div className="v">{fmt(income.v, rep)}</div><div className="mu">This month</div></div>}
        {pe && <div className="card"><div className="mu">Personal expenses</div><div className="v">{fmt(pe.v, rep)}</div></div>}
        {se && <div className="card"><div className="mu">Shared expenses</div><div className="v">{fmt(se.v, rep)}</div></div>}
        <div className="card"><div className="mu">Savings contributed</div><div className="v">{fmt(sav.v, rep)}</div></div>
        <div className="card"><div className="mu">Budget remaining</div><div className="v">{bs.length ? fmt(lim.v - spent, rep) : '—'}</div><div className="mu">{bs.length ? `of ${fmt(lim.v, rep)}` : 'No budgets set'}</div></div>
      </div>
      {missing > 0 && <div className="mu wr">Some figures are excluded: a stored exchange rate is missing.</div>}
      <BibleCard />
      <h2>Upcoming obligations</h2>
      <div className="card">
        {d.obl.filter((o) => inV(o.scope)).map((o) => <div className="row" key={o.id}><span>{o.name} <span className="mu">· {o.due_on}</span></span><b>{fmt(o.amount, o.currency)}</b></div>)}
        {d.obl.filter((o) => inV(o.scope)).length === 0 && <span className="mu">None. Add them in Setup.</span>}
      </div>
      <h2>Savings goals</h2>
      {d.goals.filter((g) => inV(g.scope)).map((g) => <div className="card" key={g.id}><b>{g.name}</b> <span className="mu">· see Goals for progress and rank</span></div>)}
    </>
  );
}
