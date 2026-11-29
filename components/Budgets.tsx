'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useCtx } from '@/lib/useSpace';
import { CATS, fmt, monthStart, sumRep } from '@/lib/money';

export default function Budgets() {
  const { space, rate, rep } = useCtx();
  const [buds, setBuds] = useState<any[]>([]);
  const [exp, setExp] = useState<any[]>([]);
  const [f, setF] = useState({ category: 'All', scope: 'personal', limit: '', currency: 'HTG' });
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const [b, e] = await Promise.all([
      supabase.from('budgets').select('*').is('deleted_at', null).order('created_at'),
      supabase.from('expenses').select('amount,currency,rate_used,scope,category').gte('spent_on', monthStart()).is('deleted_at', null),
    ]);
    setBuds(b.data ?? []); setExp(e.data ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function add() {
    const limit = Number(f.limit);
    if (!(limit > 0)) { setMsg('Enter a limit.'); return; }
    if (f.currency !== rep && !rate) { setMsg('Set the exchange rate in Setup first.'); return; }
    const { error } = await supabase.from('budgets').insert({ space_id: space, scope: f.scope, category: f.category === 'All' ? null : f.category, limit_amount: limit, currency: f.currency, rate_used: rate });
    setMsg(error ? error.message : ''); if (!error) { setF({ ...f, limit: '' }); await load(); }
  }
  async function del(id: string) {
    await supabase.from('budgets').update({ deleted_at: new Date().toISOString() }).eq('id', id); await load();
  }

  return (
    <>
      {buds.map((b) => {
        const s = sumRep(exp.filter((e) => e.scope === b.scope && (!b.category || e.category === b.category)), rep).v;
        const l = sumRep([{ amount: b.limit_amount, currency: b.currency, rate_used: b.rate_used }], rep);
        const p = l.m ? 0 : (s / l.v) * 100, col = p > 100 ? 'var(--bad)' : p >= 80 ? '#e3b25a' : 'var(--ok)';
        return (
          <div className="card" key={b.id}>
            <div className="row"><b>{b.category ?? 'All spending'} <span className="mu">· {b.scope === 'shared' ? 'Shared' : 'Personal'}</span></b><button className="x" onClick={() => del(b.id)}>✕</button></div>
            <div className="bar"><i style={{ width: `${Math.min(100, p)}%`, background: col }} /></div>
            <div style={{ color: col }}>{fmt(s, rep)} of {l.m ? '? (rate missing)' : fmt(l.v, rep)}{!l.m && (p > 100 ? ` · over by ${fmt(s - l.v, rep)}` : p >= 80 ? ` · approaching limit, ${fmt(l.v - s, rep)} left` : ` · on track, ${fmt(l.v - s, rep)} left`)}</div>
          </div>
        );
      })}
      {buds.length === 0 && <div className="card mu">No budgets yet.</div>}
      <h2>New monthly budget</h2>
      <div className="card">
        {msg && <div className="err">{msg}</div>}
        <div className="f">
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option>All</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          <select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })}><option value="personal">Personal</option><option value="shared">Shared</option></select>
          <input type="number" placeholder="Monthly limit" value={f.limit} onChange={(e) => setF({ ...f, limit: e.target.value })} />
          <select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option>HTG</option><option>USD</option></select>
        </div>
        <button className="gold" onClick={add}>Add budget</button>
      </div>
    </>
  );
}
