'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useCtx } from '@/lib/useSpace';
import { CATS, fmt, today } from '@/lib/money';

const PAY = ['Cash', 'Mobile money', 'Card', 'Bank transfer', 'Other'];
const blank = { amount: '', currency: 'HTG', desc: '', category: CATS[0], scope: 'personal', pay: PAY[0], date: today(), notes: '', received: '1' };

export default function Ledger() {
  const { space, rate, rep } = useCtx();
  const [kind, setKind] = useState<'exp' | 'inc'>('exp');
  const [f, setF] = useState(blank);
  const [edit, setEdit] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [fc, setFc] = useState('');
  const [msg, setMsg] = useState('');
  const table = kind === 'exp' ? 'expenses' : 'incomes';

  const load = useCallback(async () => {
    const col = kind === 'exp' ? 'spent_on' : 'received_on';
    const { data } = await supabase.from(table).select('*').is('deleted_at', null).order(col, { ascending: false }).limit(300);
    setRows(data ?? []);
  }, [kind, table]);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    const amount = Number(f.amount);
    if (!(amount > 0) || !f.date || !f.desc.trim()) { setMsg('Enter an amount, a description and a date.'); return; }
    if (f.currency !== rep && !rate) { setMsg('Set the exchange rate in Setup first.'); return; }
    const rate_used = (edit && edit.currency === f.currency && edit.rate_used) || rate;
    const row: Record<string, unknown> = kind === 'exp'
      ? { space_id: space, amount, currency: f.currency, rate_used, description: f.desc.trim(), category: f.category, scope: f.scope, payment_method: f.pay, spent_on: f.date, notes: f.notes || null }
      : { space_id: space, amount, currency: f.currency, rate_used, source: f.desc.trim(), received_on: f.date, status: f.received === '1' ? 'received' : 'expected', notes: f.notes || null };
    const { error } = edit ? await supabase.from(table).update(row).eq('id', edit.id) : await supabase.from(table).insert(row);
    if (error) { setMsg(error.message); return; }
    setMsg(''); setEdit(null); setF(blank); await load();
  }
  async function del(id: string) {
    if (!confirm('Delete this item?')) return;
    const { error } = await supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id);   // soft delete, kept in the audit log
    setMsg(error ? error.message : ''); await load();
  }
  function startEdit(r: any) {
    setEdit(r);
    setF({ amount: String(r.amount), currency: r.currency, desc: r.description ?? r.source ?? '', category: r.category ?? CATS[0], scope: r.scope ?? 'personal', pay: r.payment_method ?? PAY[0], date: r.spent_on ?? r.received_on, notes: r.notes ?? '', received: r.status === 'expected' ? '0' : '1' });
    window.scrollTo(0, 0);
  }
  const shown = rows.filter((r) => (!fc || r.category === fc) && (!q || `${r.description ?? r.source} ${r.notes ?? ''}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <div className="seg"><button className={kind === 'exp' ? 'on' : ''} onClick={() => { setKind('exp'); setEdit(null); setF(blank); }}>Expense</button><button className={kind === 'inc' ? 'on' : ''} onClick={() => { setKind('inc'); setEdit(null); setF(blank); }}>Income</button></div>
      <div className="card">
        <b>{edit ? 'Edit' : 'Add'} {kind === 'exp' ? 'expense' : 'income'}</b>
        {msg && <div className="err">{msg}</div>}
        <div className="f">
          <input type="number" inputMode="decimal" placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option>HTG</option><option>USD</option></select>
          <input style={{ gridColumn: '1 / 3' }} placeholder={kind === 'exp' ? 'Description' : 'Income source'} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} />
          {kind === 'exp' ? (<>
            <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
            <select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })}><option value="personal">Personal</option><option value="shared">Shared</option></select>
            <select value={f.pay} onChange={(e) => setF({ ...f, pay: e.target.value })}>{PAY.map((c) => <option key={c}>{c}</option>)}</select>
          </>) : (
            <select style={{ gridColumn: '1 / 3' }} value={f.received} onChange={(e) => setF({ ...f, received: e.target.value })}><option value="1">Received (counts as available)</option><option value="0">Expected (not counted)</option></select>
          )}
          <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          <input placeholder="Notes (optional)" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </div>
        <button className="gold" onClick={save}>{edit ? 'Save changes' : 'Add'}</button>{edit && <button onClick={() => { setEdit(null); setF(blank); }}>Cancel</button>}
      </div>
      <div className="f"><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />{kind === 'exp' && <select value={fc} onChange={(e) => setFc(e.target.value)}><option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>}</div>
      <div className="card">
        {shown.map((r) => (
          <div className="row" key={r.id}>
            <span>{r.description ?? r.source} <span className="mu">· {r.spent_on ?? r.received_on}{r.category ? ` · ${r.category}` : ''}{r.scope ? ` · ${r.scope === 'shared' ? 'Shared' : 'Personal'}` : ''}{r.status ? ` · ${r.status}` : ''}</span></span>
            <span><b className={r.status === 'received' ? 'ok' : ''}>{fmt(r.amount, r.currency)}</b><button className="x" onClick={() => startEdit(r)}>✎</button><button className="x" onClick={() => del(r.id)}>✕</button></span>
          </div>
        ))}
        {shown.length === 0 && <span className="mu">Nothing recorded yet.</span>}
      </div>
    </>
  );
}
