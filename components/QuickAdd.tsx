'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useCtx } from '@/lib/useSpace';
import { CATS, today } from '@/lib/money';

export default function QuickAdd({ onSaved }: { onSaved: () => void }) {
  const { space, rate, rep } = useCtx();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ amount: '', currency: 'HTG', desc: '', category: CATS[0], scope: 'personal' });
  const [msg, setMsg] = useState('');
  useEffect(() => {   // remember the last category, scope and currency (a convenience only, kept on this device)
    try { const p = JSON.parse(localStorage.getItem('slumi.quick') ?? '{}'); setF((x) => ({ ...x, ...p })); } catch { /* ignore */ }
  }, []);

  async function save() {
    const amount = Number(f.amount);
    if (!(amount > 0)) { setMsg('Enter an amount.'); return; }
    if (f.currency !== rep && !rate) { setMsg('Set the exchange rate in Setup first.'); return; }
    const { error } = await supabase.from('expenses').insert({ space_id: space, amount, currency: f.currency, rate_used: rate, description: f.desc.trim() || f.category, category: f.category, scope: f.scope, payment_method: 'Cash', spent_on: today() });
    if (error) { setMsg(error.message); return; }
    try { localStorage.setItem('slumi.quick', JSON.stringify({ category: f.category, scope: f.scope, currency: f.currency })); } catch { /* ignore */ }
    setF({ ...f, amount: '', desc: '' }); setMsg(''); setOpen(false); onSaved();
  }

  return (
    <>
      <button className="fab" aria-label="Quick add expense" onClick={() => setOpen(true)}>+</button>
      {open && (
        <div className="sheet" onClick={() => setOpen(false)}>
          <div className="card" onClick={(e) => e.stopPropagation()}>
            <b>Quick expense</b>
            {msg && <div className="err">{msg}</div>}
            <div className="f">
              <input autoFocus type="number" inputMode="decimal" placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
              <select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option>HTG</option><option>USD</option></select>
              <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
              <select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })}><option value="personal">Personal</option><option value="shared">Shared</option></select>
              <input style={{ gridColumn: '1 / 3' }} placeholder="Note (optional)" value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} />
            </div>
            <button className="gold" onClick={save}>Save expense</button> <button onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}
