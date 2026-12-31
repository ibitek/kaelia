// Liczby strony głównej: z tych samych paczek, które pokazuje ekran bota. Używa tego przeglądarka i skrypt publikacji.
export const DAY = 864e5, START = Date.UTC(2026, 11, 26, 19, 17), APRIL = 120; // dni od startu do końca kwietnia 2027
const thin = (L, n) => L.length <= n ? L : Array.from({ length: n }, (_, i) => L[Math.round(i * (L.length - 1) / (n - 1))]);

export function fromMid(m) {
  const P = m.pilot, K = m.kompas, lead = K.lead?.on ? K.lead : null, book = K.books.find(b => b.id === (lead?.id || 'KOMPAS')), T = lead ? book.test : K.test, A = lead ? lead.match : K.audit && { n: K.audit.n, need: K.audit.need, test: K.audit.all?.test ?? 0, real: K.audit.all?.real ?? 0 }, won = new Map((P.why.find(w => w.k === 'otwarte')?.rows || []).map(r => [r.key, r]));
  const pos = [...won.values()].map(r => ({ s: r.name, dir: r.dir, d: r.d }));
  return { t: m.t, eq: P.today?.eq ?? null, start: P.start, today: P.today?.net ?? 0, pos: pos.length ? pos : (book?.legs || []).filter(l => l.fund > 0).map(l => ({ s: l.sym.replace(/USDT$/, ''), dir: l.dir, d: l.pnl })),
    test: { ret: T.ret, dd: T.dd, conf: T.conf, coins: T.coins, dead: T.dead, days: T.days }, need: K.needConf, okx: K.okx?.test?.okx?.conf ?? null, lead: lead && { name: lead.name, hexa: !!lead.hexa, t: lead.t, stake: lead.stake, x: lead.now / lead.eq - 1, okx: lead.okx || null }, markets: P.loop.markets, trials: P.loop.trials, dry: P.loop.dry,
    audit: A || null,
    plan: { k: P.plan.k, d: P.plan.d, x: P.plan.x, pts: P.plan.pts, now: { lo: P.plan.now.lo, hi: P.plan.now.hi }, fan: P.plan.fan.filter(f => f.d <= APRIL).map(({ d, lo, mid, hi, loss }) => ({ d, lo, mid, hi, loss })), stake: P.plan.stake } };
}
export function fromFull(f, n = 260) { const F = f.state.fund; return { curve: thin(f.equity, n).map(([t, a, b]) => [t, Math.round(a), Math.round(b)]), cost: { fees: F.fees, slip: F.slip, funding: F.funding } }; }

// Ocena. Stan: ok zdane, wait za wcześnie, part częściowo, no jeszcze nie
export function grades(s) {
  const days = (s.t - START) / DAY, own = s.lead ? (s.t - s.lead.t) / DAY : days, A = s.audit, month = s.plan.fan.find(f => f.d === 30);
  return [
    { id: 'past', state: s.test.ret > 0 ? 'ok' : 'no' },
    { id: 'luck', state: s.test.conf >= 0.95 ? 'ok' : s.test.conf >= s.need ? 'part' : 'no' },
    { id: 'live', state: own < 30 ? 'wait' : s.plan.x > 0 && s.plan.k !== 'dol' && s.plan.k !== 'poza' ? 'ok' : 'no', days },
    { id: 'match', state: !A || A.n < A.need ? 'wait' : Math.abs(A.real - A.test) <= 0.02 * s.start ? 'ok' : 'no' },
    { id: 'cost', state: 'ok' },
    { id: 'storm', state: 'wait', loss: month?.loss ?? null },
    { id: 'eu', state: s.lead ? s.lead.okx ? s.lead.okx.conf >= s.need ? 'part' : 'no' : 'wait' : s.okx == null ? 'wait' : s.okx >= s.need ? 'ok' : 'no' },
    { id: 'fast', state: 'no' },
  ];
}
// Pasmo na dowolny dzień, między policzonymi dniami po prostej
export function band(fan, d) { const F = [{ d: 0, lo: 0, mid: 0, hi: 0 }, ...fan], j = F.findIndex(f => f.d >= d); if (j <= 0) return j ? F.at(-1) : F[0]; const a = F[j - 1], b = F[j], w = (d - a.d) / (b.d - a.d), m = k => a[k] + w * (b[k] - a[k]); return { d, lo: m('lo'), mid: m('mid'), hi: m('hi') }; }
