'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function Setup() {
  const [space, setSpace] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      const m = await supabase.from('space_members').select('space_id').limit(1).maybeSingle();
      if (!m.data) return;
      setSpace(m.data.space_id as string);
      const { data: u } = await supabase.auth.getUser();
      const r = await supabase.from('notification_recipients').select('email').eq('user_id', u.user?.id ?? '').maybeSingle();
      if (r.data) setEmail(r.data.email as string);
    })();
  }, []);

  async function save() {
    const { data: u } = await supabase.auth.getUser();
    if (!space || !u.user) { setMsg('No shared space found.'); return; }
    const { error } = await supabase.from('notification_recipients').upsert({ space_id: space, user_id: u.user.id, email: email.trim() }, { onConflict: 'space_id,user_id' });
    setMsg(error ? error.message : 'Saved.');
  }

  return (
    <div className="card">
      <b>Your achievement email</b>
      <div className="mu">Each person saves their own address. Both people receive every milestone email. Addresses live in the database, never in the page code.</div>
      <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="gold" onClick={save}>Save</button>
      {msg && <div className={msg === 'Saved.' ? 'ok' : 'err'}>{msg}</div>}
    </div>
  );
}
