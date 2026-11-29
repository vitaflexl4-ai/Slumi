'use client';
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, configured } from '@/lib/supabase';
import Goals from '@/components/Goals';
import Setup from '@/components/Setup';
import Dashboard from '@/components/Dashboard';
import Ledger from '@/components/Ledger';
import Budgets from '@/components/Budgets';
import MoneySetup from '@/components/MoneySetup';
import QuickAdd from '@/components/QuickAdd';
import { Faith } from '@/components/Bible';

type Tab = 'home' | 'ledger' | 'budgets' | 'goals' | 'faith' | 'setup';

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [np, setNp] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [n, setN] = useState(0);   // bumping this reloads the current screen after a quick add

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { setSession(s); if (e === 'PASSWORD_RECOVERY') setRecovery(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function signIn() {
    setErr(''); setInfo('');
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
    if (error) setErr(error.message);
  }
  async function forgot() {
    setErr(''); setInfo('');
    if (!email.trim()) { setErr('Enter your email first, then tap Forgot password.'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    if (error) setErr(error.message); else setInfo('If that email has an account, a reset link is on its way.');
  }
  async function setPassword() {
    setErr('');
    if (np.length < 8) { setErr('Use at least 8 characters.'); return; }
    const { error } = await supabase.auth.updateUser({ password: np });
    if (error) { setErr(error.message); return; }
    setRecovery(false); setNp(''); setInfo('Password updated.');
  }

  return (
    <main>
      <h1>SLUMI</h1>
      <div className="mu">Build together. Grow independently.</div>
      {!configured && <div className="card err">Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example).</div>}
      {!ready ? null : recovery && session ? (
        <div className="card">
          <b>Set a new password</b>
          <input type="password" placeholder="New password (8+ characters)" value={np} onChange={(e) => setNp(e.target.value)} />
          <button className="gold" onClick={setPassword}>Save password</button>
          {err && <div className="err">{err}</div>}
        </div>
      ) : !session ? (
        <div className="card">
          <b>Sign in</b>
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="gold" onClick={signIn}>Sign in</button> <button onClick={forgot}>Forgot password?</button>
          {err && <div className="err">{err}</div>}{info && <div className="ok">{info}</div>}
        </div>
      ) : (
        <>
          {info && <div className="ok">{info}</div>}
          <div className="seg" style={{ flexWrap: 'wrap' }}>
            {([['home', 'Home'], ['ledger', 'Ledger'], ['budgets', 'Budgets'], ['goals', 'Goals'], ['faith', 'Faith'], ['setup', 'Setup']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
            <button onClick={() => supabase.auth.signOut()}>Sign out</button>
          </div>
          {tab === 'home' && <Dashboard key={n} />}
          {tab === 'ledger' && <Ledger key={n} />}
          {tab === 'budgets' && <Budgets key={n} />}
          {tab === 'goals' && <Goals key={n} />}
          {tab === 'faith' && <Faith key={n} />}
          {tab === 'setup' && (<><MoneySetup /><Setup /></>)}
          <QuickAdd onSaved={() => setN(n + 1)} />
        </>
      )}
    </main>
  );
}
