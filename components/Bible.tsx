'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useCtx } from '@/lib/useSpace';

type Cat = { id: number; name: string; reflection: string; daily_reminder: string };
type Verse = { id: string; category_id: number | null; reference: string; translation: string; text: string };
type Fav = { user_id: string; verse_id: string; shared: boolean };
type View = { verse_id: string; viewed_at: string };
const localDay = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

function useBible() {
  const { space, uid } = useCtx();
  const [cats, setCats] = useState<Cat[]>([]);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [favs, setFavs] = useState<Fav[]>([]);
  const [views, setViews] = useState<View[]>([]);
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    const [c, v, f, w] = await Promise.all([
      supabase.from('bible_categories').select('*').order('id'),
      supabase.from('bible_verses').select('id,category_id,reference,translation,text').eq('active', true),
      supabase.from('verse_favorites').select('user_id,verse_id,shared'),
      supabase.from('verse_views').select('verse_id,viewed_at').order('viewed_at', { ascending: false }).limit(60),
    ]);
    setCats((c.data ?? []) as Cat[]); setVerses((v.data ?? []) as Verse[]); setFavs((f.data ?? []) as Fav[]); setViews((w.data ?? []) as View[]); setLoaded(true);
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { space, uid, cats, verses, favs, views, loaded, load };
}

export function BibleCard() {
  const b = useBible();
  const [cat, setCat] = useState('');
  const [busy, setBusy] = useState(false);
  const library = b.verses.filter((v) => v.category_id !== null);
  const today = b.views[0] && localDay(b.views[0].viewed_at) === localDay(new Date().toISOString()) ? b.verses.find((v) => v.id === b.views[0].verse_id) : undefined;

  const shuffle = useCallback(async (c: string) => {
    if (busy || library.length === 0) return;
    setBusy(true);
    const pool = library.filter((v) => c === '' || v.category_id === Number(c));
    const recent = b.views.slice(0, Math.floor(library.length / 2)).map((x) => x.verse_id);   // prefer verses not shown recently
    const cur = b.views[0]?.verse_id;
    let a = pool.filter((v) => v.id !== cur && !recent.includes(v.id));
    if (!a.length) a = pool.filter((v) => v.id !== cur);
    if (!a.length) a = pool;
    const pick = a[Math.floor(Math.random() * a.length)];
    await supabase.from('verse_views').insert({ verse_id: pick.id });
    await b.load(); setBusy(false);
  }, [b, busy, library]);

  useEffect(() => { if (b.loaded && !today && library.length) void shuffle(''); }, [b.loaded, today, library.length]); // eslint-disable-line

  if (!b.loaded || !today) return <div className="card mu">Loading today’s verse…</div>;
  const k = b.cats.find((x) => x.id === today.category_id);
  const mine = b.favs.find((f) => f.verse_id === today.id && f.user_id === b.uid);
  async function toggleFav() {
    if (mine) await supabase.from('verse_favorites').delete().eq('verse_id', today!.id).eq('user_id', b.uid ?? '');
    else await supabase.from('verse_favorites').insert({ space_id: b.space, verse_id: today!.id });
    await b.load();
  }
  return (
    <div className="card">
      <div className="mu">Daily Bible Encouragement · {k?.name}</div>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 21, margin: '10px 0 4px' }}>“{today.text}”</p>
      <div className="mu">{today.reference} ({today.translation})</div>
      <div style={{ marginTop: 8 }}><span className="mu">Reflection (our words, not Scripture): </span>{k?.reflection}</div>
      <div className="ok" style={{ marginTop: 4 }}>Daily reminder: {k?.daily_reminder}</div>
      <div className="f" style={{ marginTop: 10 }}>
        <button className="gold" onClick={() => shuffle(cat)} disabled={busy}>Shuffle</button>
        <button onClick={toggleFav}>{mine ? '★ Saved' : '☆ Save'}</button>
        <select value={cat} style={{ gridColumn: '1 / 3' }} onChange={(e) => { setCat(e.target.value); void shuffle(e.target.value); }}>
          <option value="">All themes</option>{b.cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
    </div>
  );
}

// [reference, what it says, in practice, question for me, question for us, prayer]  (our words, not Scripture)
const WF: [string, string, string, string, string, string][] = [
  ['Luke 16:10', 'Faithfulness in small matters shows trustworthiness in larger ones.', 'Track every small expense for a month.', 'Where am I already faithful with little?', 'What small habit can we keep together?', 'Lord, help us be faithful with what we have.'],
  ['Proverbs 21:5', 'Careful planning leads to plenty, while hurry leads to lack.', 'Write the month’s budget before the month starts.', 'What do I plan well, and what do I rush?', 'When will we plan our month together?', 'Lord, give us patience to plan well.'],
  ['Proverbs 21:20', 'Wise people store up for the future instead of spending everything.', 'Build an emergency fund, even a small one.', 'What could I set aside each month?', 'What would a safe cushion look like for us?', 'Lord, teach us to prepare wisely.'],
  ['Proverbs 22:7', 'Debt creates an obligation to a lender. This is a caution, not a condemnation.', 'List your debts and a payoff order. Avoid new debt you cannot plan to repay.', 'Which debt weighs on me most?', 'How will we avoid unnecessary debt together?', 'Lord, give us wisdom with borrowing.'],
  ['1 Timothy 6:6-10', 'Contentment is valuable, and it is the love of money, not money itself, that causes harm.', 'Separate needs from wants before buying.', 'What do I truly need this month?', 'What does “enough” look like for us?', 'Lord, keep our hearts content and free from greed.'],
  ['2 Corinthians 9:7', 'Giving should be willing and cheerful, not forced.', 'Agree on a giving amount together and give only willingly.', 'What do I want to give, and why?', 'What amount can we both give gladly?', 'Lord, make us cheerful givers.'],
  ['James 1:5', 'God invites us to ask for wisdom, and gives generously.', 'Pause and ask for wisdom before large purchases.', 'What decision am I facing now?', 'What should we pray about together?', 'Lord, we ask for your wisdom.'],
  ['Ecclesiastes 4:9-10', 'Partners help each other through setbacks.', 'Hold a short money check-in each week.', 'How can I support my partner’s goals?', 'When is our weekly check-in?', 'Lord, help us lift each other up.'],
];
const FP: [string, string][] = [
  ['Faithful stewardship', 'Care for what we have been given.'], ['Financial honesty', 'Share true numbers, with no hidden spending.'],
  ['Responsible spending', 'Needs before wants, with a monthly plan.'], ['Saving consistently', 'Contribute regularly, even small amounts.'],
  ['Generosity', 'Give willingly and agree the amount together.'], ['Avoiding unnecessary debt', 'Borrow only with a clear plan to repay.'],
  ['Mutual respect and independence', 'Each person’s own money and choices are respected.'], ['Supporting each other’s goals', 'Cheer on and help with each other’s goals.'],
];

export function Faith() {
  const b = useBible();
  const [sub, setSub] = useState<'wis' | 'fav' | 'fnd'>('wis');
  const [fnd, setFnd] = useState<Record<string, { commitment: string; agreed: boolean }>>({});
  useEffect(() => {
    if (!b.space) return;
    supabase.from('foundation_commitments').select('principle,commitment,agreed').eq('space_id', b.space).then(({ data }) => {
      const m: Record<string, { commitment: string; agreed: boolean }> = {};
      (data ?? []).forEach((r: any) => { m[r.principle] = { commitment: r.commitment ?? '', agreed: r.agreed }; });
      setFnd(m);
    });
  }, [b.space]);
  const byRef = (r: string) => b.verses.find((v) => v.reference === r);
  async function saveFnd(p: string, next: { commitment: string; agreed: boolean }) {
    setFnd({ ...fnd, [p]: next });
    await supabase.from('foundation_commitments').upsert({ space_id: b.space, principle: p, commitment: next.commitment, agreed: next.agreed, updated_by: b.uid, updated_at: new Date().toISOString() }, { onConflict: 'space_id,principle' });
  }
  async function toggleShare(f: Fav) { await supabase.from('verse_favorites').update({ shared: !f.shared }).eq('verse_id', f.verse_id).eq('user_id', f.user_id); await b.load(); }
  async function removeFav(f: Fav) { await supabase.from('verse_favorites').delete().eq('verse_id', f.verse_id).eq('user_id', f.user_id); await b.load(); }
  const favRows = b.favs.filter((f) => f.user_id === b.uid || f.shared);

  return (
    <>
      <div className="seg">{([['wis', 'Wisdom'], ['fav', 'Favorites'], ['fnd', 'Foundation']] as const).map(([k, l]) => <button key={k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{l}</button>)}</div>
      {sub === 'wis' && (<>
        <h2>Biblical Financial Wisdom</h2>
        <div className="mu">Scripture appears in quotes (World English Bible, public domain). Everything else is explanation and application, not Scripture.</div>
        {WF.map((w) => { const v = byRef(w[0]); return (
          <div className="card" key={w[0]}>
            <div className="mu">Scripture · {w[0]} ({v?.translation ?? 'WEB'})</div>
            <p style={{ fontFamily: 'Georgia, serif', margin: '6px 0' }}>“{v?.text ?? '…'}”</p>
            <div><b>What it says:</b> {w[1]}</div><div><b>In practice:</b> {w[2]}</div>
            <div className="mu" style={{ marginTop: 6 }}>For me: {w[3]}<br />For us: {w[4]}</div>
            <details><summary>Short prayer (optional)</summary>{w[5]}</details>
          </div>); })}
      </>)}
      {sub === 'fav' && (<>
        <h2>Saved favorites</h2>
        {favRows.map((f) => { const v = b.verses.find((x) => x.id === f.verse_id); const mine = f.user_id === b.uid; if (!v) return null; return (
          <div className="card" key={f.user_id + f.verse_id}>
            <p style={{ fontFamily: 'Georgia, serif', margin: '0 0 4px' }}>“{v.text}”</p>
            <div className="mu">{v.reference} ({v.translation}){mine ? (f.shared ? ' · shared with your partner' : '') : ' · shared by your partner'}</div>
            {mine && <div className="seg"><button onClick={() => toggleShare(f)}>{f.shared ? 'Stop sharing' : 'Share with partner'}</button><button onClick={() => removeFav(f)}>Remove</button></div>}
          </div>); })}
        {favRows.length === 0 && <div className="card mu">No favorites yet. Tap ☆ Save on a verse.</div>}
      </>)}
      {sub === 'fnd' && (<>
        <h2>Our Financial Foundation</h2>
        <div className="mu">Principles to agree on together. Scripture here is for encouragement and reflection, never to shame, pressure or control either of you. Each person’s own money and choices stay respected.</div>
        {FP.map(([t, d]) => { const x = fnd[t] ?? { commitment: '', agreed: false }; return (
          <div className="card" key={t}><b>{t}</b><div className="mu">{d}</div>
            <textarea rows={2} placeholder="Our commitment" value={x.commitment} onChange={(e) => setFnd({ ...fnd, [t]: { ...x, commitment: e.target.value } })} onBlur={() => saveFnd(t, x)} />
            <label><input type="checkbox" checked={x.agreed} style={{ width: 'auto', minHeight: 0 }} onChange={(e) => saveFnd(t, { ...x, agreed: e.target.checked })} /> We agree</label>
          </div>); })}
      </>)}
    </>
  );
}
