// Mroczny motyw, czyli centrala. Duże okno porównuje Kaelię z rynkiem i płynnie przechodzi w jej wybory i ich wynik.
// Obok żyje cały zespół, niżej sito wariantów i prognoza, a z boku to, co Kaelia właśnie rozważa.
// Liczby są prawdziwe. Losowe są tylko przykładowe drogi w prognozie i podpis o tym mówi.
const TAU = Math.PI * 2, K = 120, HOUR = 36e5, TFS = [['15m', 9e5], ['1h', 36e5], ['4h', 144e5], ['1d', 864e5]], LANES = ['1m', '5m', '15m', '1h', '4h', '1d'];
export const LISTA = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XAUUSDT', 'SPYUSDT', 'QQQUSDT', 'NVDAUSDT', 'TSLAUSDT', 'AAPLUSDT'], START = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XAUUSDT', 'SPYUSDT', 'NVDAUSDT'], KEY = 'kaelia-porownanie';
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = k => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, out = k => 1 - (1 - k) ** 3, mix = (a, b, k) => a + (b - a) * k;
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, ink = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, hash = s => { let h = 7; for (const x of s) h = (h * 31 + x.charCodeAt(0)) >>> 0; return h; };

/** Przebieg [[czas, wartość], …] sprowadzony do n punktów rozłożonych równo między a i b */
export function resample(L, a, b, n = K) {
  const o = new Array(n); let j = 0; for (let i = 0; i < n; i++) { const t = a + (b - a) * i / (n - 1); while (j < L.length - 1 && L[j + 1][0] <= t) j++; const [t0, v0] = L[j], y = L[j + 1]; o[i] = t <= t0 || !y ? v0 : v0 + (y[1] - v0) * (t - t0) / (y[0] - t0); } return o;
}
/** Rozsuwa napisy w pionie, żeby na siebie nie wchodziły, i nie wypuszcza ich poza okno */
export function spread(ys, gap, lo, hi) {
  const id = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b] || a - b), o = ys.slice(); gap = Math.min(gap, (hi - lo) / Math.max(1, ys.length - 1));
  id.forEach((q, i) => { o[q] = Math.max(o[q], i ? o[id[i - 1]] + gap : lo); }); for (let i = id.length - 1; i >= 0; i--) o[id[i]] = Math.min(o[id[i]], i === id.length - 1 ? hi : o[id[i + 1]] - gap); return o;
}
/** Zakres z testu (5, 10, 50, 90 i 95 na 100 przebiegów) zamieniony na wynik po d dniach dla odchylenia z */
export function fanAt(fan, d, z) {
  const F = [{ d: 0, lo5: 0, lo: 0, mid: 0, hi: 0, hi5: 0 }, ...fan]; let i = 0; while (i < F.length - 2 && F[i + 1].d < d) i++; const a = F[i], b = F[i + 1], q = lim((Math.sqrt(d) - Math.sqrt(a.d)) / (Math.sqrt(b.d) - Math.sqrt(a.d) || 1)), v = k => mix(a[k], b[k], q);
  const P = [[-1.645, v('lo5')], [-1.282, v('lo')], [0, v('mid')], [1.282, v('hi')], [1.645, v('hi5')]]; let j = 0; while (j < 3 && P[j + 1][0] < z) j++; const [x0, y0] = P[j], [x1, y1] = P[j + 1]; return y0 + (y1 - y0) * (z - x0) / (x1 - x0);
}
/** Ile ostatnich prób przeszło naukę, a ile z nich zarobiło też na danych, których nie znały */
export const sieve = L => ({ all: L.length, one: L.filter(x => x[1] != null).length, two: L.filter(x => x[1] > 0).length });

class Plotno {
  constructor(el, x) { this.el = el; this.x = x; this.c = el.getContext('2d'); new ResizeObserver(() => this.size()).observe(el.parentElement); el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); this.m = [e.clientX - r.left, e.clientY - r.top]; }); el.addEventListener('pointerleave', () => { this.m = null; }); }
  size() { const p = this.el.parentElement, w = p.clientWidth, h = p.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h || w === this.w && h === this.h && d === this.d) return; Object.assign(this, { w, h, d }); this.el.width = w * d; this.el.height = h * d; this.c.setTransform(d, 0, 0, d, 0, 0); this.fresh?.(); }
  font(px, wt = 500) { this.c.font = `${wt} ${px * (this.z || 1)}px Saira`; }
}

// ---------- duże okno ----------
class Okno extends Plotno {
  constructor(el, x) { super(el, x); this.L = new Map(); this.mode = 0; this.at = -1e9; this.V = {}; this.lo = this.glo = -0.02; this.hi = this.ghi = 0.05; this.grid = 0; }
  item(key) { let o = this.L.get(key); if (!o) { const n = () => new Float32Array(2 * K); o = { key, i: this.L.size, p: n(), f: n(), g: n(), new: true }; for (const k of ['a', 'w', 'lx', 'ly', 'la', 'fill']) o[k] = o['f' + k] = o['g' + k] = 0; o.c = [150, 156, 168]; o.fc = o.c; o.gc = o.c; this.L.set(key, o); } return o; }
  /** Co sekundę: przebiegi w procentach od startu */
  data() {
    const { S, hist, chosen } = this.x, s = S.st, F = s.fund, now = s.t, live = y => S.p?.[y]?.[0]; this.V = {}; this.P = s.pos.filter(p => p.fund).sort((a, b) => b.fund - a.fund);
    const eq = (S.eqh || []).filter(e => e[0] >= F.since && e[0] < now).map(e => [e[0], e[1] / F.start - 1]); this.V.KAELIA = resample([[F.since, 0], ...eq, [now, F.eq / F.start - 1]], F.since, now); this.t = [F.since, now];
    for (const y of chosen) { const h = hist.get(y); if (!h?.length) continue; const b = h.find(e => e[0] >= F.since - 9e5)?.[1] || h[0][1], L = h.filter(e => e[0] > F.since).map(e => [e[0], e[1] / b - 1]); this.V[y] = resample([[F.since, 0], ...L, ...(live(y) ? [[now, live(y) / b - 1]] : [])], F.since, now); }
    const t0 = Math.min(now - HOUR, ...this.P.map(p => p.t0)); this.pt = [t0, now];
    for (const p of this.P) { const h = (hist.get(p.sym) || []).filter(e => e[0] > p.t0 && e[0] < now); this.V['@' + p.key] = resample([[t0, 0], [p.t0, 0], ...h.map(e => [e[0], p.dir * (e[1] / p.px - 1)]), [now, p.dir * ((live(p.sym) || p.now) / p.px - 1)]], t0, now); }
    this.goal();
  }
  go(mode) { if (this.mode === mode && this.at > 0) return; for (const o of this.L.values()) { o.f.set(o.p); for (const k of ['a', 'w', 'lx', 'ly', 'la', 'fill']) o['f' + k] = o[k]; o.fc = o.c; } this.mode = mode; this.at = this.cut = performance.now(); this.sp = 0; this.spot = null; this.goal(); }
  fresh() { this.goal(); for (const o of this.L.values()) { o.p.set(o.g); o.f.set(o.g); } }
  goal() {
    if (!this.w || !this.V.KAELIA) return; const { C, chosen } = this.x, M = this.mode, slim = this.w < 560, l = this.l = slim ? 40 : 52, z0 = this.z = this.w > 1100 ? 1.14 : 1, r = this.r = this.w - (slim ? 112 : 138 * z0), t = this.top = 14, b = this.b = this.h - 28, P = this.P, keys = new Set(['KAELIA', ...chosen.filter(y => this.V[y]), ...P.map(p => '@' + p.key)]);
    for (const [k, o] of this.L) if (!keys.has(k)) { o.ga = o.gla = 0; if (o.a < 0.02) this.L.delete(k); }
    const shown = M === 0 ? [...keys].filter(k => k[0] !== '@') : [...keys].filter(k => k[0] === '@'), all = shown.flatMap(k => [Math.min(...this.V[k]), Math.max(...this.V[k])]).concat(0), hi = Math.max(...all), lo = Math.min(...all), pad = Math.max(0.004, (hi - lo) * 0.07); this.ghi = hi + pad; this.glo = lo - pad;
    const X = i => l + (r - l) * i / (K - 1), Y = v => t + (this.ghi - v) / (this.ghi - this.glo) * (b - t), line = (o, v) => { for (let i = 0; i < K; i++) { o.g[2 * i] = X(i); o.g[2 * i + 1] = Y(v[i]); } };
    const ord = shown.map(k => this.V[k].at(-1)), ly = spread(ord.map(Y), slim ? 15 : 18, t + 4, b - 4);
    const bars = P.slice().sort((a, c) => c.pnl - a.pnl), rh = Math.min(38, (b - t + 16) / Math.max(1, bars.length)), up = Math.max(1, ...bars.map(p => p.pnl)), dn = Math.max(1, ...bars.map(p => -p.pnl)), side = slim ? 84 : 120, room = this.w - 2 * side - 16, z = side + 8 + room * dn / (up + dn), y0 = t + ((b - t + 16) - rh * bars.length) / 2;
    for (const k of keys) {
      const o = this.item(k), pick = k[0] === '@', p = pick && P.find(q => '@' + q.key === k), v = this.V[k], at = shown.indexOf(k); o.sym = pick ? p.sym : k; o.pos = p || null; o.gfill = 0;
      if (M < 2) {
        const on = pick ? M === 1 : M === 0; line(o, on ? v : pick ? this.V.KAELIA : new Array(K).fill(0)); o.ga = !on ? 0 : pick ? (this.spot ? (this.spot === k ? 1 : 0.3) : 0.75) : k === 'KAELIA' ? 1 : this.spot === k ? 1 : this.spot && this.spot !== 'KAELIA' ? 0.42 : 0.6; o.gw = k === 'KAELIA' ? 3 : this.spot === k ? 2.6 : 1.6;
        o.gc = pick ? (v.at(-1) >= 0 ? C.up : C.down) : k === 'KAELIA' ? C.kai : this.spot === k ? C.ink : C.dim; o.gla = on ? (pick && this.spot && this.spot !== k ? 0.55 : 1) : 0; o.glx = r + 14; o.gly = on ? ly[at] : Y(0); o.gfill = k === 'KAELIA' && M === 0 ? 1 : 0;
      } else if (pick) { const i = bars.indexOf(p), y = y0 + rh * (i + 0.5), x1 = z + p.pnl / (up + dn) * room; for (let j = 0; j < K; j++) { o.g[2 * j] = mix(z, x1, j / (K - 1)); o.g[2 * j + 1] = y; } o.ga = 1; o.gw = Math.max(5, rh * 0.52); o.gc = p.pnl >= 0 ? C.up : C.down; o.gla = 1; o.gly = y; o.glx = x1 + (p.pnl >= 0 ? 10 : -10); }
      else { const y1 = y0 - 4, y2 = y0 + rh * bars.length + 4; for (let j = 0; j < K; j++) { o.g[2 * j] = z; o.g[2 * j + 1] = mix(y1, y2, j / (K - 1)); } o.ga = k === 'KAELIA' ? 0.8 : 0; o.gw = 1.5; o.gc = C.kai; o.gla = 0; }
      if (o.new) { o.new = false; o.p.set(pick && M !== 1 ? this.L.get('KAELIA').g : o.g); o.f.set(o.p); o.c = o.fc = o.gc; o.lx = o.flx = o.glx; o.ly = o.fly = o.gly; o.w = o.fw = o.gw; }
    }
  }
  frame(t, dt) {
    if (!this.w || !this.L.size) return; const { c, x } = this, { C, still, tr, pct, susd, coin, when } = x, M = this.mode; this.sp = (this.sp || 0) + dt * 1000; if (!this.born) this.born = t; c.clearRect(0, 0, this.w, this.h);
    const q = still ? 1 : Math.min(1, dt * 5); this.lo += (this.glo - this.lo) * q; this.hi += (this.ghi - this.hi) * q; this.grid += ((M < 2 ? 1 : 0) - this.grid) * q;
    // podgląd wartości pod myszką
    const hov = M < 2 && this.m && this.m[0] > this.l - 4 && this.m[0] < this.r + 4 ? Math.round(lim((this.m[0] - this.l) / (this.r - this.l)) * (K - 1)) : -1; this.hov = hov >= 0;
    if (hov >= 0) { let best = null, bd = 60; for (const o of this.L.values()) if (o.ga > 0) { const d = Math.abs(o.p[2 * hov + 1] - this.m[1]); if (d < bd) { bd = d; best = o.key; } } if (best !== this.spot) { this.spot = best; this.goal(); if (M) x.onSpot(best?.[0] === '@' ? this.L.get(best).pos : null); else x.onVs(best && best !== 'KAELIA' ? best : null); } }
    const Y = v => this.top + (this.hi - v) / (this.hi - this.lo) * (this.b - this.top), st = [0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5].find(s => (this.hi - this.lo) / s <= 7) || 10; c.textBaseline = 'middle'; this.font(12.5, 400); c.textAlign = 'right';
    if (this.grid > 0.02) for (let v = Math.ceil(this.lo / st) * st; v <= this.hi; v += st) { const y = Y(v), zero = Math.abs(v) < 1e-9; c.strokeStyle = ink(zero ? C.zero : C.rule, this.grid); c.lineWidth = 1; c.beginPath(); c.moveTo(this.l, Math.round(y) + 0.5); c.lineTo(this.r, Math.round(y) + 0.5); c.stroke(); c.fillStyle = ink(C.dim, this.grid); c.fillText(zero ? '0%' : tr(pct(v, st < 0.01 ? 1 : 0)), this.l - 9, y); }
    const [ta, tb] = M === 0 ? this.t : this.pt, nx = this.w < 560 ? 2 : 4; c.fillStyle = ink(C.dim, this.grid); for (let i = 0; i <= nx; i++) { c.textAlign = i ? i === nx ? 'right' : 'center' : 'left'; c.fillText(i === nx ? tr('teraz') : when(ta + (tb - ta) * i / nx), this.l + (this.r - this.l) * i / nx, this.h - 10); }
    // linie, które w trzeciej scenie prostują się w słupki
    const reveal = still ? 1 : out(lim((t - this.born) / 1500)), O = [...this.L.values()].sort((a, b) => (a.key === 'KAELIA') - (b.key === 'KAELIA') || (a.key === this.spot) - (b.key === this.spot)); c.save(); if (reveal < 1) { c.beginPath(); c.rect(0, 0, this.l + (this.w - this.l) * reveal, this.h); c.clip(); } c.lineJoin = 'round';
    for (const o of O) {
      const k = still ? 1 : ease(lim((t - this.at - (o.i % 24) * 16) / 950)); if (k < 1) { for (let i = 0; i < 2 * K; i++) o.p[i] = mix(o.f[i], o.g[i], k); for (const n of ['a', 'w', 'lx', 'ly', 'la', 'fill']) o[n] = mix(o['f' + n], o['g' + n], k); o.c = [0, 1, 2].map(i => mix(o.fc[i], o.gc[i], k)); } else { for (let i = 0; i < 2 * K; i++) o.p[i] += (o.g[i] - o.p[i]) * q; for (const n of ['a', 'w', 'lx', 'ly', 'la', 'fill']) o[n] += (o['g' + n] - o[n]) * q; o.c = [0, 1, 2].map(i => mix(o.c[i], o.gc[i], q)); }
      if (o.a < 0.01) continue; c.beginPath(); for (let i = 0; i < K; i++) c[i ? 'lineTo' : 'moveTo'](o.p[2 * i], o.p[2 * i + 1]);
      if (o.key === 'KAELIA' || o.key === this.spot && M === 1) for (const [m, a] of [[7, 0.07], [3.4, 0.16]]) { c.strokeStyle = ink(o.c, a * o.a); c.lineWidth = o.w * m; c.stroke(); }
      c.strokeStyle = ink(o.c, o.a); c.lineWidth = o.w; c.stroke();
      if (o.fill > 0.02) { c.lineTo(this.r, this.b); c.lineTo(this.l, this.b); c.closePath(); const g = c.createLinearGradient(0, this.top, 0, this.b); g.addColorStop(0, ink(o.c, 0.2 * o.fill)); g.addColorStop(1, ink(o.c, 0)); c.fillStyle = g; c.fill(); }
    }
    c.restore();
    if (hov >= 0) { const hx = this.l + (this.r - this.l) * hov / (K - 1); c.strokeStyle = ink(C.zero); c.lineWidth = 1; c.beginPath(); c.moveTo(hx, this.top); c.lineTo(hx, this.b); c.stroke(); c.fillStyle = ink(C.ink); c.textAlign = hx > (this.l + this.r) / 2 ? 'right' : 'left'; this.font(12.5, 500); c.fillText(when(ta + (tb - ta) * hov / (K - 1)), hx + (hx > (this.l + this.r) / 2 ? -8 : 8), this.top + 4); }
    // końcówki i podpisy
    if (reveal > 0.9) for (const o of O) {
      if (o.la < 0.03) continue; const e = hov >= 0 ? hov : K - 1, ex = o.p[2 * e], ey = o.p[2 * e + 1], big = o.key === 'KAELIA', left = M === 2 && o.pos?.pnl < 0;
      if (M < 2) { c.fillStyle = ink(o.c, Math.min(1, o.la * o.a * 1.4)); c.beginPath(); c.arc(ex, ey, big ? 4.5 : 3, 0, TAU); c.fill(); if (big && !still) { const w = t / 1600 % 1; c.strokeStyle = ink(o.c, (1 - w) * 0.8 * o.la); c.lineWidth = 1.5; c.beginPath(); c.arc(ex, ey, 5 + 13 * out(w), 0, TAU); c.stroke(); } }
      const v = this.V[o.key], name = big ? 'Kaelia' : (o.pos ? (o.pos.dir > 0 ? '▲ ' : '▼ ') : '') + tr(coin(o.sym)), val = M === 2 ? tr(susd(o.pos?.pnl || 0, 0)) : v ? tr(pct(v[e], 1)) : ''; c.textAlign = 'left'; this.font(big ? 15 : 13.5, big ? 700 : 600); const a = c.measureText(name + ' ').width; this.font(big ? 15 : 13.5, 500); const all = a + c.measureText(val).width, x0 = left ? o.lx - all : o.lx;
      c.fillStyle = ink(big ? C.kait : C.ink, o.la); this.font(big ? 15 : 13.5, big ? 700 : 600); c.fillText(name, x0, o.ly + 0.5); this.font(big ? 15 : 13.5, 500); c.fillStyle = ink(big ? C.kait : o.pos ? (o.pos.pnl >= 0 && M === 2 || M < 2 && v?.[e] >= 0 ? C.upt : C.downt) : C.dim, o.la); c.fillText(val, x0 + a, o.ly + 0.5);
    }
    // po kolei każda pozycja i powód, dla którego Kaelia ją trzyma
    if (M === 1 && !this.hov && this.P.length) { const n = still ? 0 : Math.floor((this.sp - 1300) / 1900), key = n >= 0 ? '@' + this.P[n % this.P.length].key : null; if (key !== this.spot) { this.spot = key; this.goal(); x.onSpot(key && this.P[n % this.P.length]); } }
    if (M === 0 && !this.hov) { const Q = x.chosen.filter(y => this.V[y]), n = still ? -1 : Math.floor((this.sp - 1800) / 2600), key = n >= 0 && Q.length ? Q[n % Q.length] : null; if (key !== this.spot) { this.spot = key; this.goal(); x.onVs(key); } }
  }
  /** Ile trwa scena, zanim przejdzie w następną */
  long() { return [1800 + 2600 * Math.max(3, this.x.chosen.length), 1300 + 1900 * (this.P?.length || 1), 9000][this.mode]; }
}

// ---------- zespół: jedna kropka to jedna pozycja, a wysokość to jej wynik ----------
class Chmura extends Plotno {
  constructor(el, x) { super(el, x); this.D = new Map(); this.hot = {}; this.M = 0.1; el.addEventListener('click', () => { if (this.near) x.onPick(this.near.q); }); }
  y(m) { const s = 0.01; return this.mid - Math.sign(m) * Math.log1p(Math.abs(m) / s) / Math.log1p(this.M / s) * (this.h / 2 - 16); }
  fresh() { this.mid = this.h / 2; this.data(); for (const e of this.D.values()) { e.x = e.gx; e.y = e.gy; } }
  data() {
    const s = this.x.S.st, p = this.x.S.p || {}; if (!this.w || !s?.ready) return; const A = s.pos.filter(q => !q.want && q.px), val = q => q.dir * ((p[q.sym]?.[0] ?? q.now) / q.px - 1), first = !this.D.size, seen = new Set(); this.M = Math.max(0.12, ...A.map(q => Math.abs(val(q)))) * 1.04;
    const side = Math.min(124, this.w * 0.38), l = 40, wd = this.w - l - side, cx = l + wd / 2, dry = A.filter(q => !q.fund).map(q => ({ q, h: hash(q.key), m: val(q) })).sort((a, b) => a.h - b.h); let r = 4.2, R;
    do { r -= 0.2; const d = 2 * r + 0.9; R = new Map(); for (const e of dry) { const k = Math.round(this.y(e.m) / d); if (!R.has(k)) R.set(k, []); R.get(k).push(e); } } while (r > 1.3 && Math.max(0, ...[...R.values()].map(L => L.length)) * (2 * r + 0.9) > wd); this.r = r; const d = 2 * r + 0.9;
    const set = (key, o) => { seen.add(key); let e = this.D.get(key); if (!e) { e = { x: first ? cx : o.gx, y: first ? this.mid : o.gy, born: first ? 0 : performance.now() }; this.D.set(key, e); } Object.assign(e, o); };
    for (const [k, L] of R) L.forEach((e, i) => set(e.q.key, { q: e.q, m: e.m, gx: cx + ((i + 1) >> 1) * (i % 2 ? 1 : -1) * d, gy: k * d }));
    const F = A.filter(q => q.fund).map(q => ({ q, m: val(q) })), ly = spread(F.map(e => this.y(e.m)), 19, 14, this.h - 14); F.forEach((e, i) => set(e.q.key, { q: e.q, m: e.m, gx: this.w - side + 10, gy: this.y(e.m), gl: ly[i], fund: true })); for (const k of this.D.keys()) if (!seen.has(k)) this.D.delete(k);
    this.n = { dry: dry.length, up: dry.filter(e => e.m > 0).length, fund: F.length };
  }
  tick(u) { const t = performance.now(); for (const k in u) this.hot[k] = t; }
  frame(t, dt) {
    if (!this.w || !this.D.size) return; const { c } = this, { C, still, tr, pct, susd, coin } = this.x, q = still ? 1 : Math.min(1, dt * 3.4); c.clearRect(0, 0, this.w, this.h); c.textBaseline = 'middle'; this.font(12.5, 400); c.textAlign = 'right';
    for (const v of [0.2, 0.1, 0.05, 0.02, 0, -0.02, -0.05, -0.1, -0.2]) { if (Math.abs(v) > this.M) continue; const y = Math.round(this.y(v)) + 0.5; c.strokeStyle = ink(v ? C.rule : C.zero); c.lineWidth = 1; c.beginPath(); c.moveTo(40, y); c.lineTo(this.w, y); c.stroke(); c.fillStyle = ink(C.dim); c.fillText(v ? tr(pct(v, 0)) : '0', 33, y); }
    const B = { up: [], down: [], hot: [] }, F = []; let near = null, nd = 14;
    for (const e of this.D.values()) { e.x += (e.gx - e.x) * q; e.y += (e.gy - e.y) * q; if (e.fund) { e.l = e.l == null ? e.gl : e.l + (e.gl - e.l) * q; F.push(e); } else { const h = t - (this.hot[e.q.sym] || -1e9); (h < 500 && !still ? B.hot : e.m > 0 ? B.up : B.down).push(e); if (e.born && t - e.born < 1400) { c.strokeStyle = ink(C.kai, 1 - (t - e.born) / 1400); c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, 3 + 16 * out((t - e.born) / 1400), 0, TAU); c.stroke(); } } if (this.m) { const d = Math.hypot(e.x - this.m[0], e.y - this.m[1]); if (d < nd) { nd = d; near = e; } } }
    const dots = (L, col, r) => { c.fillStyle = col; c.beginPath(); for (const e of L) { c.moveTo(e.x + r, e.y); c.arc(e.x, e.y, r, 0, TAU); } c.fill(); }; dots(B.up, ink(C.up, 0.72), this.r); dots(B.down, ink(C.down, 0.72), this.r); dots(B.hot.filter(e => e.m > 0), ink(C.upt), this.r * 1.15); dots(B.hot.filter(e => e.m <= 0), ink(C.downt), this.r * 1.15);
    for (const e of F) { const col = e.m >= 0 ? C.up : C.down, lit = e.q.key === this.x.spot; e.s = (e.s || 0) + ((lit ? 1 : 0) - (e.s || 0)) * q; if (e.s > 0.02) { c.fillStyle = ink(col, 0.2 * e.s); c.beginPath(); c.roundRect(e.x - 12, e.l - 11, this.w - e.x + 10, 22, 7); c.fill(); } c.strokeStyle = ink(col, 0.55); c.lineWidth = 1; c.beginPath(); c.moveTo(e.x + 6, e.y); c.lineTo(e.x + 16, e.l); c.stroke(); c.fillStyle = ink(col); c.beginPath(); c.arc(e.x, e.y, 5.5 + 2 * e.s, 0, TAU); c.fill(); c.strokeStyle = ink(C.ink); c.lineWidth = 1.5; c.stroke(); c.textAlign = 'left'; this.font(13, 600); c.fillStyle = ink(C.ink); const n = tr(coin(e.q.sym)); c.fillText(n, e.x + 20, e.l); const w = c.measureText(n + ' ').width; this.font(13, 500); c.fillStyle = ink(e.q.pnl >= 0 ? C.upt : C.downt); c.fillText(tr(susd(e.q.pnl, 0)), e.x + 20 + w, e.l); }
    if (near !== this.near) { this.near = near; this.el.style.cursor = near ? 'pointer' : ''; } if (near) { c.strokeStyle = ink(C.ink); c.lineWidth = 1.5; c.beginPath(); c.arc(near.x, near.y, this.r + 4, 0, TAU); c.stroke(); } this.x.onNear(near, this);
  }
}

// ---------- ewolucja: sito, przez które przechodzą prawdziwe próby hodowli ----------
class Sito extends Plotno {
  constructor(el, x) { super(el, x); this.A = []; this.i = 0; this.due = 0; this.hit = [0, 0]; }
  fresh() { this.A = []; }
  frame(t, dt) {
    const { c, w, h } = this, { C, S, still, tr } = this.x, R = S.evo?.recent || []; if (!w || !R.length) return; c.clearRect(0, 0, w, h); const l = 34, g1 = l + (w - l) * 0.4, g2 = l + (w - l) * 0.68, end = w - 14, top = 26, bot = h - 30, Q = LANES.filter(f => R.some(e => e[2] === f)), Y = f => top + (bot - top) * (Q.indexOf(f) + 0.5) / Q.length, N = sieve(R); c.textBaseline = 'middle';
    this.font(12.5, 400); Q.forEach(f => { c.fillStyle = ink(C.dim); c.textAlign = 'right'; c.fillText(tr(f), l - 8, Y(f)); c.strokeStyle = ink(C.rule); c.lineWidth = 1; c.beginPath(); c.moveTo(l, Math.round(Y(f)) + 0.5); c.lineTo(end, Math.round(Y(f)) + 0.5); c.stroke(); });
    // jedna drobina to jedna próba: skąd przyszła, tam odpada albo przechodzi dalej
    if (!still) { this.due += dt * 15; while (this.due > 1) { this.due--; const e = R[this.i++ % R.length]; if (this.A.length < 90) this.A.push({ e, x: l, y: Y(e[2]) + (Math.random() - 0.5) * (bot - top) / Q.length * 0.72, v: (w - l) / (2.1 + Math.random() * 0.9), vy: 0, dead: 0 }); } }
    this.A = this.A.filter(p => {
      if (p.dead) { p.dead += dt; p.vy += 520 * dt; p.x += p.v * 0.12 * dt; p.y += p.vy * dt; if (p.dead > 0.75 || p.y > h) return false; } else { const x0 = p.x; p.x += p.v * dt; if (x0 < g1 && p.x >= g1) { this.hit[0] = 1; if (p.e[1] == null) { p.x = g1; p.dead = 0.01; } else p.one = true; } else if (x0 < g2 && p.x >= g2) { this.hit[1] = 1; if (!(p.e[1] > 0)) { p.x = g2; p.dead = 0.01; } else p.two = true; } if (p.x > end) return false; }
      const col = p.dead ? C.down : p.two ? C.up : p.one ? C.kait : C.ink, a = p.dead ? 1 - p.dead / 0.75 : 0.95; if (!p.dead) { const g = c.createLinearGradient(p.x - 30, 0, p.x, 0); g.addColorStop(0, ink(col, 0)); g.addColorStop(1, ink(col, 0.5)); c.strokeStyle = g; c.lineWidth = 1.6; c.beginPath(); c.moveTo(Math.max(l, p.x - 30), p.y); c.lineTo(p.x, p.y); c.stroke(); } c.fillStyle = ink(col, a); c.beginPath(); c.arc(p.x, p.y, 2.3, 0, TAU); c.fill(); return true;
    });
    [[g1, 'Nauka', N.one], [g2, 'Nowe dane', N.two]].forEach(([x, name, n], i) => { this.hit[i] *= Math.exp(-dt * 6); c.strokeStyle = ink(C.kai, 0.55 + 0.45 * this.hit[i]); c.lineWidth = 2 + 2 * this.hit[i]; c.beginPath(); c.moveTo(x, top - 4); c.lineTo(x, bot + 4); c.stroke(); c.textAlign = 'center'; this.font(13, 600); c.fillStyle = ink(C.ink); c.fillText(tr(name), x, 9); this.font(13, 500); c.fillStyle = ink(C.dim); c.fillText(g2 - g1 > 118 ? tr(`przeszło ${n} z ${N.all}`) : `${n} / ${N.all}`, x, h - 11); });
  }
}

// ---------- prognoza: konto do dziś i 30 dni naprzód według testu ----------
class Prognoza extends Plotno {
  constructor(el, x) { super(el, x); this.W = []; this.next = 0; }
  fresh() { this.W = []; }
  frame(t, dt) {
    const { c, w, h } = this, { C, S, still, tr, usd } = this.x, P = S.pilot?.plan, F = S.st?.fund; if (!w || !P?.fan || !F) return; c.clearRect(0, 0, w, h); const E = 30, fan = P.fan.filter(f => f.d <= E), l = 4, r = w - 74, m = l + (r - l) * 0.24, eq = F.eq, V = q => eq * (1 + q), hist = (S.eqh || []).filter(e => e[0] >= F.since), hv = hist.map(e => e[1]).concat(F.start), hi = Math.max(V(fanAt(fan, E, 1.9)), ...hv), lo = Math.min(V(fanAt(fan, E, -1.9)), ...hv), Y = v => 12 + (hi - v) / (hi - lo) * (h - 40), X = d => m + (r - m) * d / E;
    const band = (a, b, al) => { c.beginPath(); c.moveTo(m, Y(eq)); for (const f of fan) c.lineTo(X(f.d), Y(V(f[a]))); for (const f of fan.slice().reverse()) c.lineTo(X(f.d), Y(V(f[b]))); c.closePath(); c.fillStyle = ink(C.kai, al); c.fill(); }; band('hi5', 'lo5', 0.08); band('hi', 'lo', 0.12);
    c.strokeStyle = ink(C.zero); c.lineWidth = 1; c.beginPath(); c.moveTo(m, Math.round(Y(eq)) + 0.5); c.lineTo(r, Math.round(Y(eq)) + 0.5); c.stroke();
    // przykładowe drogi: każda mieści się w tym samym rozkładzie, co przebiegi z testu
    const mk = () => { const p = []; let b = 0; for (let i = 0; i <= 44; i++) { const d = E * i / 44; if (i) b += (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.732 * Math.sqrt(E / 44); p.push(V(i ? fanAt(fan, d, lim(b / Math.sqrt(d), -1.9, 1.9)) : 0) / eq); } return { p, t0: t }; };
    if (still) while (this.W.length < 24) this.W.push({ ...mk(), t0: -1e9 }); else if (t > this.next) { this.next = t + 240; this.W.push(mk()); if (this.W.length > 34) this.W.shift(); }
    this.W.forEach((o, i) => { const k = lim((t - o.t0) / 1700), n = k * 44, age = this.W.length - i, a = k < 1 ? 0.95 : 0.42 * lim((36 - age) / 24, 0.12), end = o.p.at(-1) >= 1, col = k < 1 ? C.ink : end ? C.up : C.down; c.beginPath(); for (let j = 0; j <= Math.floor(n); j++) c[j ? 'lineTo' : 'moveTo'](X(E * j / 44), Y(o.p[j] * eq)); const j = Math.floor(n), y = j < 44 ? mix(o.p[j], o.p[j + 1], n - j) : o.p[44]; c.lineTo(X(E * n / 44), Y(y * eq)); c.strokeStyle = ink(col, a); c.lineWidth = k < 1 ? 1.5 : 1; c.stroke(); c.fillStyle = ink(col, Math.min(1, a * 1.8)); c.beginPath(); c.arc(X(E * n / 44), Y(y * eq), k < 1 ? 2.4 : 2, 0, TAU); c.fill(); });
    if (hist.length > 1) { const a = hist[0][0], z = S.st.t, H = resample([...hist.map(e => [e[0], e[1]]), [z, eq]], a, z, 70); c.beginPath(); H.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](l + (m - l) * i / 69, Y(v))); c.strokeStyle = ink(C.kai); c.lineWidth = 2.4; c.lineJoin = 'round'; c.stroke(); }
    c.fillStyle = ink(C.kait); c.beginPath(); c.arc(m, Y(eq), 4.5, 0, TAU); c.fill(); c.textBaseline = 'middle'; this.font(12.5, 400); c.fillStyle = ink(C.dim); c.textAlign = 'center'; c.fillText(tr('dziś'), m, h - 10); c.textAlign = 'right'; c.fillText(tr('za 30 dni'), r, h - 10);
    const f = fan.at(-1), ys = spread([Y(V(f.hi)), Y(V(f.mid)), Y(V(f.lo))], 16, 10, h - 30); c.textAlign = 'left'; ['hi', 'mid', 'lo'].forEach((k, i) => { this.font(13, k === 'mid' ? 600 : 500); c.fillStyle = ink(k === 'mid' ? C.ink : k === 'hi' ? C.upt : C.downt); c.fillText(tr(usd(V(f[k]), 0)), r + 9, ys[i]); });
  }
}

/** Licznik, w którym cyfry przewijają się na nowe miejsce */
function odo(el, s) {
  if (el.dataset.v === s) return; el.dataset.v = s; el.setAttribute('aria-label', s); const L = [...s]; while (el.children.length > L.length) el.firstChild.remove(); while (el.children.length < L.length) el.prepend(document.createElement('span'));
  L.forEach((x, i) => { const e = el.children[i]; if (/\d/.test(x)) { if (e.className !== 'd') { e.className = 'd'; e.innerHTML = `<i>${[...'0123456789'].join('\n')}</i>`; } e.firstChild.style.transform = `translateY(${-10 * x}%)`; } else if (e.textContent !== x || e.className) { e.className = ''; e.textContent = x; } });
}

export function mount({ $, S, put, num, usd, susd, pct, cls, coin, esc, tr, age, when, prices, theme, onPick }) {
  const html = document.documentElement, box = $('#centrala'), ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } }, live = () => theme() === 'mroczny' && S.view === 'roj' && S.st?.ready && !document.hidden;
  const saved = (() => { try { const v = JSON.parse(ls(KEY)); return Array.isArray(v) ? v.filter(y => LISTA.includes(y)) : null; } catch { return null; } })(), chosen = saved || START.slice(), hist = new Map(), still = matchMedia('(prefers-reduced-motion: reduce)').matches, SCENES = ['Kontra rynek', 'Wybory Kaelii', 'Co z tego wyszło'];
  box.innerHTML = `<section class="kafel konto"><div class="kh"><h2>Konto demo</h2><button id="kino">Kino</button></div><p class="odo" id="codo" role="img" data-raw></p><p class="csub" id="csub"></p><div id="cmix"></div><div id="cgoal"></div></section>
    <section class="kafel duze"><header><div><h2 id="chead"></h2><p class="note" id="cnote"></p></div><div class="sceny" role="group" aria-label="Scena">${SCENES.map((s, i) => `<button data-scena="${i}">${s}<i></i></button>`).join('')}</div></header><div class="cv"><canvas id="cokno" role="img" aria-label="Wykres: Kaelia i wybrane rynki"></canvas></div><footer><div class="wybor" role="group" aria-label="Z czym porównać">${LISTA.map(y => `<button data-cmp="${y}"></button>`).join('')}</div><div class="powod" id="cwhy"></div></footer></section>
    <section class="kafel zespol"><h2>Zespół na żywo</h2><p class="note" id="cteam"></p><div class="cv"><canvas id="cchmura" role="img" aria-label="Wynik każdej otwartej pozycji"></canvas><div id="cnear" class="tip" hidden></div></div></section>
    <section class="kafel sito"><h2>Ewolucja</h2><p class="odo mala" id="ctry" role="img" data-raw></p><p class="note" id="cevo"></p><div class="cv"><canvas id="csito" role="img" aria-label="Sito, przez które przechodzą próby hodowli"></canvas></div></section>
    <section class="kafel jutro"><h2>Prognoza na 30 dni</h2><p class="lead2" id="codds"></p><p class="note">Zakres i przykładowe drogi według testu na 5 latach. To nie obietnica.</p><div class="cv"><canvas id="cprog" role="img" aria-label="Możliwe drogi konta przez 30 dni"></canvas></div></section>
    <section class="kafel mysli"><h2>Co Kaelia teraz rozważa</h2><div class="teraz" data-raw aria-hidden="true"><b id="cb"></b><p id="cp"></p></div><ol id="cecho" class="echo" data-raw></ol></section><button id="kinox">Zamknij widok kinowy</button>`;
  const css = n => getComputedStyle(html).getPropertyValue(n).trim(), x = { S, hist, chosen, still, tr, pct, susd, usd, coin, when, C: null, onPick };
  const dress = () => { if (theme() === 'mroczny') x.C = { up: rgb(css('--up')), down: rgb(css('--down')), upt: rgb(css('--upt')), downt: rgb(css('--downt')), ink: rgb(css('--ink')), dim: rgb(css('--dim')), rule: rgb(css('--rule')), zero: rgb(css('--zero')), kai: rgb(css('--honey')), kait: rgb(css('--ai')) }; }; dress(); x.C ||= { up: [0, 0, 0] };
  x.onVs = y => { x.vs = y; if (S.st?.ready) head(); }; x.onSpot = p => { x.spot = p?.key; put('#cwhy', p ? `<b>${p.dir > 0 ? '▲' : '▼'} ${coin(p.sym)}</b> <span>${p.dir > 0 ? 'gra na wzrost' : 'gra na spadek'}</span> <span>${esc(p.whyIn || '')}</span> <span class="${cls(p.pnl)}">${susd(p.pnl)}</span>` : ''); };
  x.onNear = (e, o) => { const t = $('#cnear'); if (!e) { if (!t.hidden) t.hidden = true; return; } t.hidden = false; put(t, `<b>${esc(e.q.name)}</b><span>${e.q.dir > 0 ? '▲ Long' : '▼ Short'} ${coin(e.q.sym)}, <span class="${cls(e.m)}">${pct(e.m, 2)}</span></span><br><span class="dim">${e.q.fund ? usd(e.q.fund, 0) : 'na sucho'}</span>`); t.style.left = lim(e.x + 14, 0, Math.max(0, o.w - t.offsetWidth - 4)) + 'px'; t.style.top = lim(e.y - 20, 0, Math.max(0, o.h - t.offsetHeight - 4)) + 'px'; };
  const okno = new Okno($('#cokno'), x), chmura = new Chmura($('#cchmura'), x), sito = new Sito($('#csito'), x), prog = new Prognoza($('#cprog'), x), ALL = [okno, chmura, sito, prog]; let hold = 0;

  // historia cen dla porównań i dla pozycji, odświeżana co 10 minut
  let busy = false, got = 0; async function load(force) {
    if (busy || !live() || !force && Date.now() - got < 6e5) return; busy = true; got = Date.now(); const F = S.st.fund, span = Date.now() - F.since, [tf, ms] = TFS.find(q => span / q[1] <= 420) || TFS[3], Q = [...new Set([...chosen, ...S.st.pos.filter(p => p.fund).map(p => p.sym)])], n = Math.min(490, Math.ceil(span / ms) + 3);
    const one = async () => { for (let y; (y = Q.shift());) { const r = await prices(y, tf, n).catch(() => []); if (r.length) { hist.set(y, r.map(k => [k[0] * 1000 + ms, k[4]])); if (S.st?.ready) okno.data(); } } }; await Promise.all([one(), one(), one()]); busy = false;
  }
  const swap = (el, s, ms = 420) => { if (el.dataset.s === s) return; const cut = el.dataset.k !== String(okno.mode); el.dataset.s = s; el.dataset.k = okno.mode; el.textContent = s; if (cut && !still) el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
  function head() {
    const F = S.st.fund, P = S.st.pos.filter(p => p.fund), sum = P.reduce((a, p) => a + p.pnl, 0), M = okno.mode;
    swap($('#chead'), M === 0 ? x.vs && okno.V[x.vs] ? `Kaelia ${pct(F.eq / F.start - 1, 1)}, ${coin(x.vs)} ${pct(okno.V[x.vs].at(-1), 1)}` : `Kaelia ${pct(F.eq / F.start - 1, 1)} od startu` : M === 1 ? `${P.length} otwartych pozycji Kaelii` : `Otwarte pozycje dają razem ${susd(sum, 0)}`);
    swap($('#cnote'), M === 0 ? 'Zmiana od startu konta. Zaznacz niżej, z czym ją porównać.' : M === 1 ? 'Nad zerem zarabia, pod zerem traci. ▲ gra na wzrost, ▼ gra na spadek.' : 'Wynik każdej pozycji po kosztach, od najlepszej.');
    box.dataset.scena = M; for (const b of box.querySelectorAll('[data-scena]')) if (b.nodeName === 'BUTTON') b.setAttribute('aria-pressed', +b.dataset.scena === M);
    for (const b of box.querySelectorAll('[data-cmp]')) { const n = tr(coin(b.dataset.cmp)); if (b.textContent !== n) b.textContent = n; b.setAttribute('aria-pressed', chosen.includes(b.dataset.cmp)); }
  }
  const scene = m => { x.vs = null; okno.go(m); x.onSpot(null); head(); };

  function draw() {
    if (!live()) return; const F = S.st.fund, E = S.evo, L = S.pilot?.loop, G = S.pilot?.goal, day = F.eq - F.dayEq, free = Math.max(0, F.eq - F.gross), all = F.long + F.short + free, bar = (k, v) => v > 0 ? `<i class="${k}" style="flex:${(v / all).toFixed(4)}"></i>` : '';
    odo($('#codo'), tr(usd(F.eq))); put('#csub', `<span class="${cls(F.eq - F.start)}">${pct(F.eq / F.start - 1, 2)}</span> <span>od startu</span> <span class="${cls(day)}">${susd(day, 0)}</span> <span>dziś</span>`);
    put('#cmix', `<div class="mix" role="img" aria-label="Podział konta">${bar('d', F.short)}${bar('u', F.long)}${bar('g', free)}</div><dl class="mixl"><div><dt><i class="d"></i>Na spadki</dt><dd>${usd(F.short, 0)}</dd></div><div><dt><i class="u"></i>Na wzrosty</dt><dd>${usd(F.long, 0)}</dd></div><div><dt><i class="g"></i>Czeka</dt><dd>${usd(free, 0)}</dd></div></dl>`);
    if (G) { const D = G.done.slice(-6), from = G.from; put('#cgoal', `<div class="cele"><span>Następny cel</span><b>${usd(G.to, 0)}</b></div><div class="drabina">${D.map(d => `<i class="ok" title="${usd(d[1], 0)}, ${when(d[0])}"></i>`).join('')}<i class="now"><u style="width:${(100 * lim((F.eq - from) / (G.to - from))).toFixed(1)}%"></u></i></div><p class="note">${D.length ? `Zdobyte: ${D.length}, ostatni to ${usd(D.at(-1)[1], 0)}.` : 'Pierwszy cel przed nami.'}</p>`); }
    if (E) { odo($('#ctry'), tr(num(Math.max(E.trials, L?.trials || 0), 0))); put('#cevo', `sprawdzonych wariantów. ${L ? `${L.dry} ćwiczy na sucho, ${L.fund ? `${L.fund} gra pieniędzmi.` : 'żaden nie gra jeszcze pieniędzmi.'}` : ''} ${E.resting || !E.rate ? 'Hodowla teraz odpoczywa, więc to powtórka 400 ostatnich prób.' : 'Tak wygląda 400 ostatnich prób.'}`); }
    const f = S.pilot?.plan?.later?.[0]; if (f) { const a = Math.round(100 * (1 - (f.half?.loss ?? f.loss))), b = Math.round(100 * (1 - f.loss)); put('#codds', `${Math.min(a, b)}–${Math.max(a, b)}% szans, że będzie na plusie`); }
    okno.data(); chmura.data(); const n = chmura.n; if (n) put('#cteam', `${n.dry} pozycji ćwiczy na sucho, z czego ${n.up} zarabia. Większe kropki to ${n.fund} pozycji za pieniądze.`); head(); load();
  }

  // ---------- myśli: zdania z prawdziwych danych, po jednym ----------
  const queue = []; let cur = null;
  function thoughts() {
    const s = S.st, F = s.fund, L = S.pilot?.loop, A = S.pilot?.alarm, P = s.pos.filter(p => p.fund).sort((a, b) => b.pnl - a.pnl), M = Object.values(S.p || {}).filter(m => m[1] != null), T = [], left = (S.kompas?.next || 0) - Date.now();
    if (left > 6e4) T.push(['Następna decyzja', `Za ${age(left)} policzę cały układ od nowa.`]); if (M.length > 9) T.push(['Rynek', `Rośnie ${M.filter(m => m[1] > 0).length} z ${M.length} rynków, na które teraz patrzę.`]); if (F.gross) T.push(['Podział', `Na spadki stawiam ${usd(F.short, 0)}, na wzrosty ${usd(F.long, 0)}.`]);
    if (P.length > 1) T.push(['Pozycje', `Najwięcej daje ${coin(P[0].sym)}, a najsłabiej wypada ${coin(P.at(-1).sym)}.`]); if (A) T.push(['Ryzyko', `Od szczytu brakuje ${num(A.dd * 100, 1)}%. Alarm włącza się przy ${num(A.limit * 100, 0)}%.`]);
    if (L) { T.push(['Ewolucja', L.fund ? `Pieniądze dostało ${L.fund} wariantów z ${num(L.trials, 0)}.` : `Sprawdziłam ${num(L.trials, 0)} wariantów. Pieniędzy nie dostał jeszcze żaden.`]); T.push(['Nauka', `Oceniłam już ${L.bets} zakończonych zakładów.`]); }
    for (const q of (S.pilot?.queue || []).slice(0, 4)) T.push([q.name, `Ćwiczy na sucho, dzień ${q.n} z ${q.need}, ${q.text}.`]); for (const p of P.slice().sort(() => Math.random() - 0.5).slice(0, 5)) if (p.whyIn) { const g = p.id === 'RAZEM7' && S.powod?.(p), w = g ? g.text.split(/(?<=[a-ząćęłńóśźż)]\.)\s/)[0].replace(/\.$/, '') : tr(p.whyIn); T.push([`${coin(p.sym)}, ${p.para ? 'arbitraż opłat' : p.dir > 0 ? 'gra na wzrost' : 'gra na spadek'}`, w[0].toUpperCase() + w.slice(1) + '.', true]); } return T.sort(() => Math.random() - 0.5);
  }
  function say(h, s) { const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('span'), U = $('#cecho'); b.textContent = h; p.textContent = s; li.append(b, p); U.prepend(li); while (U.children.length > 16) U.lastChild.remove(); }
  function think(t, now) {
    if (now) { queue.unshift(now); if (cur) cur.until = 0; } if (cur && t < cur.until) { const n = still ? 1e9 : Math.floor((t - cur.t0) / 24); if (cur.n < cur.s.length) { cur.n = Math.min(cur.s.length, n); $('#cp').textContent = cur.s.slice(0, cur.n); } return; }
    if (!queue.length) queue.push(...thoughts()); if (!cur && queue.length > 7) for (const k of queue.splice(0, 6)) say(tr(k[0]), k[2] ? k[1] : tr(k[1])); const k = queue.shift(); if (!k) return; if (cur) say(cur.b, cur.s);
    cur = { b: tr(k[0]), s: k[2] ? k[1] : tr(k[1]), t0: t, n: 0 }; cur.until = t + cur.s.length * 24 + 3000; $('#cb').textContent = cur.b; $('#cp').textContent = still ? cur.s : '';
  }
  function event(e) { if (!live() || !['wejscie', 'wyjscie'].includes(e.kind)) return; think(performance.now(), [e.kind === 'wejscie' ? 'Nowa pozycja' : 'Pozycja zamknięta', e.text]); scene(1); hold = 0; }

  // ---------- jedna pętla dla wszystkich kafli ----------
  let pt = 0, seen = performance.now(), hide; const wake = () => { seen = performance.now(); }; for (const e of ['pointermove', 'pointerdown', 'keydown', 'touchstart']) addEventListener(e, wake, { passive: true });
  const isKino = () => 'kino' in html.dataset, loop = t => {
    if (live()) {
      const dt = Math.min(0.2, (t - (pt || t)) / 1000); pt = t; if (okno.at < 0) okno.at = t; if (!still) { const T = okno.long(), k = (t - okno.at) / T; if (okno.hov || t < hold) okno.at += okno.at + dt * 1000 < t - 1000 ? dt * 1000 : 0; else if (k >= 1) scene((okno.mode + 1) % 3); box.style.setProperty('--k', t < hold ? 1 : lim(k).toFixed(3)); }
      for (const o of ALL) try { o.frame(t, dt); } catch (e) { if (!o.bad) { o.bad = true; console.error(e); } } think(t);
    }
    if (live() && !still && (isKino() || t - (okno.cut || 0) < 1400 || t - okno.born < 1700)) requestAnimationFrame(loop); else setTimeout(() => requestAnimationFrame(loop), !live() ? 700 : still ? 1000 : performance.now() - seen > 18e4 ? 90 : 18);
  }; requestAnimationFrame(loop);
  function kino(v) { if (v === isKino()) return; if (v) html.dataset.kino = ''; else delete html.dataset.kino; if (v) { html.requestFullscreen?.().catch(() => {}); okno.born = chmura.born = 0; okno.L.clear(); chmura.D.clear(); scene(0); } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); idle(); }
  const idle = () => { html.classList.remove('bezmyszy'); clearTimeout(hide); if (isKino()) hide = setTimeout(() => html.classList.add('bezmyszy'), 2000); };
  addEventListener('pointermove', idle, { passive: true }); document.addEventListener('keydown', e => { if (e.key === 'Escape') kino(false); }); document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) kino(false); });
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'kino') kino(true); else if (b.id === 'kinox') kino(false); else if (b.dataset.scena) { scene(+b.dataset.scena); hold = performance.now() + 45_000; } else if (b.dataset.cmp) { const y = b.dataset.cmp, i = chosen.indexOf(y); if (i >= 0) chosen.splice(i, 1); else chosen.push(y); ls(KEY, JSON.stringify(chosen)); if (okno.mode) scene(0); okno.data(); head(); if (i < 0 && !hist.has(y)) load(true); } });
  addEventListener('motyw', () => { dress(); if (theme() === 'mroczny') { okno.born = 0; draw(); } else kino(false); });
  return { draw, event, kino, tick: d => { if (live()) chmura.tick(d.u); } };
}
