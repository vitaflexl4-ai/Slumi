export const CATS = ['Food and groceries','Transportation','Electricity and utilities','Internet and phone','Housing','Health','Personal expenses','Activities and entertainment','Giving','Other'];
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const monthStart = () => today().slice(0, 8) + '01';
// rate = HTG per 1 USD, stored on each row when it was saved. No rate means no conversion (never guessed).
export const toRep = (amt: number, cur: string, rate: number | null, rep: string): number | null =>
  cur === rep ? amt : rate ? (cur === 'USD' ? amt * rate : amt / rate) : null;
export const fmt = (n: number, c: string) => `${n < 0 ? '-' : ''}${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: c === 'USD' ? 2 : 0 })} ${c}`;
export type Row = { amount: number; currency: string; rate_used: number | null };
export const sumRep = (rows: Row[], rep: string) => {
  let v = 0, m = 0;
  rows.forEach((r) => { const x = toRep(Number(r.amount), r.currency, r.rate_used, rep); if (x == null) m++; else v += x; });
  return { v, m };
};
