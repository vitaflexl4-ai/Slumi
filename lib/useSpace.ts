'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export function useCtx() {
  const [c, setC] = useState<{ space: string | null; uid: string | null; rate: number | null; rep: string; ready: boolean }>({ space: null, uid: null, rate: null, rep: 'HTG', ready: false });
  const load = useCallback(async () => {
    const { data: u } = await supabase.auth.getUser();
    const m = await supabase.from('space_members').select('space_id').limit(1).maybeSingle();
    const space = (m.data?.space_id as string) ?? null;
    const p = u.user ? await supabase.from('profiles').select('report_currency').eq('id', u.user.id).maybeSingle() : null;
    const r = space ? await supabase.from('exchange_rates').select('htg_per_usd').eq('space_id', space).order('effective_on', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle() : null;
    setC({ space, uid: u.user?.id ?? null, rate: r?.data ? Number(r.data.htg_per_usd) : null, rep: (p?.data?.report_currency as string) ?? 'HTG', ready: true });
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { ...c, reload: load };
}
