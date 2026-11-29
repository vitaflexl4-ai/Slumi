'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useCtx } from '@/lib/useSpace';
import { today } from '@/lib/money';

export default function MoneySetup() {
  const { space, uid, rate, rep, reload } = useCtx();
  const [msg, setMsg] = useState('');
  const [rt, setRt] = useState('');
  const [v, setV] = useState({ fp: '', fs: '', cp: '', cs: '', cur: 'HTG', on: '', oa: '', od: today(), os: 'personal' });
  const done = async (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => { const { error } = await p; setMsg(error ? error.message : ok); await reload(); };
  const fund = (scope: string, amt: string) => amt !== '' && done(supabase.from('fund_snapshots').insert({ space_id: space, scope, amount: Number(amt), currency: v.cur, rate_used: rate, as_of: today() }), 'Funds saved.');
  const commit = (scope: string, amt: string) => amt !== '' && done(supabase.from('savings_commitments').insert({ space_id: space, scope, amount: Number(amt), currency: v.cur, rate_used: rate }), 'Savings commitment saved.');

  return (
    <>
      {msg && <div className="card">{msg}</div>}
      <div className="card"><b>Currency</b>
        <div className="mu">Current rate: {rate ? `${rate} HTG per 1 USD` : 'not set'}. Enter your own rate. Each record keeps the rate it was saved with, so changing it never rewrites history.</div>
        <div className="f"><input type="number" placeholder="HTG per 1 USD" value={rt} onChange={(e) => setRt(e.target.value)} />
          <button className="gold" onClick={() => Number(rt) > 0 && done(supabase.from('exchange_rates').insert({ space_id: space, htg_per_usd: Number(rt) }), 'Rate saved.')}>Save rate</button></div>
        <div className="f"><select value={rep} onChange={(e) => uid && done(supabase.from('profiles').update({ report_currency: e.target.value }).eq('id', uid), 'Reporting currency saved.')}><option>HTG</option><option>USD</option></select></div>
      </div>
      <div className="card"><b>Current funds and monthly savings commitment</b>
        <div className="mu">Funds are your own entered balance as of today, not verified by any bank.</div>
        <select value={v.cur} onChange={(e) => setV({ ...v, cur: e.target.value })}><option>HTG</option><option>USD</option></select>
        <div className="f"><input type="number" placeholder="My funds now" value={v.fp} onChange={(e) => setV({ ...v, fp: e.target.value })} /><button onClick={() => fund('personal', v.fp)}>Save my funds</button>
          <input type="number" placeholder="Shared funds now" value={v.fs} onChange={(e) => setV({ ...v, fs: e.target.value })} /><button onClick={() => fund('shared', v.fs)}>Save shared funds</button>
          <input type="number" placeholder="I save per month" value={v.cp} onChange={(e) => setV({ ...v, cp: e.target.value })} /><button onClick={() => commit('personal', v.cp)}>Save my commitment</button>
          <input type="number" placeholder="We save per month" value={v.cs} onChange={(e) => setV({ ...v, cs: e.target.value })} /><button onClick={() => commit('shared', v.cs)}>Save shared commitment</button></div>
      </div>
      <div className="card"><b>Add obligation</b>
        <div className="f"><input placeholder="Name (rent, tuition…)" value={v.on} onChange={(e) => setV({ ...v, on: e.target.value })} /><input type="number" placeholder="Amount" value={v.oa} onChange={(e) => setV({ ...v, oa: e.target.value })} />
          <input type="date" value={v.od} onChange={(e) => setV({ ...v, od: e.target.value })} /><select value={v.os} onChange={(e) => setV({ ...v, os: e.target.value })}><option value="personal">Personal</option><option value="shared">Shared</option></select></div>
        <button className="gold" onClick={() => v.on.trim() && Number(v.oa) > 0 && done(supabase.from('obligations').insert({ space_id: space, scope: v.os, name: v.on.trim(), amount: Number(v.oa), currency: v.cur, rate_used: rate, due_on: v.od }), 'Obligation added.')}>Add</button></div>
    </>
  );
}
