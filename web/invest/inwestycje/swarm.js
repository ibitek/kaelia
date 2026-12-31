import { robot, EAR } from './robots.js';
import { theme } from './motyw.js';
// Mapa rynków. Każdy efekt odpowiada prawdziwemu zdarzeniu: transakcji, pozycji, likwidacji.
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const TAU = Math.PI * 2;
// Oszczędne rysowanie: tło (rynki, nici, licznik) odświeża się raz na sekundę, a płynnie ruszają się tylko roboty i fale.
// Na komputerze z botem mapa jest celowo oszczędna: bez myszki stoi i odświeża się raz na sekundę, a pod myszką ożywa.
// Na stronie publicznej bogatszą, płynną wersję dokłada podglad/roj-strona.js.
const FPS = { hover: 12, calm: 1 }, BACK = 1000;
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };

export class Swarm {
  constructor(bg, fg, { onHover, onPick, fmt }) {
    Object.assign(this, { bg, fg, onHover, onPick, fmt }); this.b = bg.getContext('2d'); this.f = fg.getContext('2d');
    this.dress = () => { this.look = theme() === 'domyslny'; this.C = { up: css('--up'), down: css('--down'), honey: css('--honey'), ai: css('--ai'), hunt: css('--hunt'), upt: css('--upt'), downt: css('--downt'), ink: css('--ink'), dim: css('--dim'), bg: css('--bg'), panel: css('--panel'), line: css('--line') }; }; this.dress();
    this.nodes = {}; this.bees = new Map(); this.waves = []; this.eq = 1e4; this.start = 1e4; this.shown = 1e4; this.mouse = null; this.on = true; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; this.eco = !document.querySelector('#zdalny');
    addEventListener('motyw', () => { this.dress(); this.waves = []; if (this.look) this.size(); });
    new ResizeObserver(() => this.size()).observe(bg.parentElement);
    fg.addEventListener('pointermove', e => { const r = fg.getBoundingClientRect(); this.mouse = [e.clientX - r.left, e.clientY - r.top]; });
    fg.addEventListener('pointerleave', () => { this.mouse = null; onHover(null); });
    fg.addEventListener('click', e => { const r = fg.getBoundingClientRect(); this.mouse = [e.clientX - r.left, e.clientY - r.top]; const h = this.hit(); if (h) onPick(h); });
    this.seen = performance.now(); const wake = () => { this.seen = performance.now(); }; for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake, { passive: true });
    const loop = t => { if (this.on && !document.hidden && this.w) this.frame(t); setTimeout(() => requestAnimationFrame(loop), 1000 / this.rate()); }; requestAnimationFrame(loop);
  }
  rate() { return this.still || !this.on || !this.look || document.hidden ? 1 : this.mouse ? FPS.hover : FPS.calm; }
  // Spokojna klatka: nic się nie kręci, zmieniają się tylko liczby i miejsca robotów
  get calm() { return this.still || this.eco && !this.mouse; }
  size() {
    const p = this.bg.parentElement, w = p.clientWidth, h = p.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
    this.w = w; this.h = h; this.d = d; this.pics = new Map(); this.bt = 0; for (const c of [this.bg, this.fg]) { c.width = w * d; c.height = h * d; } this.b.setTransform(d, 0, 0, d, 0, 0); this.f.setTransform(d, 0, 0, d, 0, 0); this.place();
  }
  markets(list) { list.forEach((m, i) => { this.nodes[m.sym] ||= { ...m, i, fixed: true, flow: [1, 1], px: 0, ch: 0, vol: 0 }; }); this.N = list.length; this.place(); }
  place() {
    if (!this.w || !this.N) return; const m = Math.min(this.w, this.h), tall = this.h > this.w * 1.1;
    this.cx = this.w / 2; this.cy = this.h * 0.49; this.R = Math.max(46, m * 0.125);
    const many = this.N > 12, rx = this.w / 2 - Math.max(44, this.w * 0.075), ry = this.h * 0.49 - Math.max(52, this.h * 0.085);
    for (const n of Object.values(this.nodes)) { const a = TAU * (n.i / this.N) - Math.PI / 2 + Math.PI / this.N; const k = (tall ? 1 : 1 + 0.08 * Math.abs(Math.sin(2 * a))) * (many && n.i % 2 ? (tall ? 0.7 : 0.72) : 1); n.x = this.cx + rx * Math.cos(a) * k; n.y = this.cy + ry * Math.sin(a) * k; n.x = Math.min(this.w - 40, Math.max(40, n.x)); n.y = Math.min(this.h - 52, Math.max(40, n.y)); }
  }
  tick(d) {
    for (const s in d.p) { const n = this.nodes[s]; if (!n) continue;[n.px, n.ch, n.vol] = d.p[s]; }
    for (const s in d.u) {
      const n = this.nodes[s], [b, a, mb, ma] = d.u[s]; if (!n) continue; n.flow[0] = n.flow[0] * 0.996 + b; n.flow[1] = n.flow[1] * 0.996 + a;
      // próg fali dopasowuje się do rynku, żeby BTC nie zagłuszał reszty
      for (const [v, up] of [[mb, 1], [ma, 0]]) { n.big = (n.big || 5e3) * 0.997 + v * 0.003 * 3; if (v > 3000 && v > n.big * 1.2) this.wave(n, up, Math.min(1, Math.log10(v / 3000) / 2.4)); }
    }
    for (const [s, dir, v] of d.l) { const n = this.nodes[s]; if (n) this.waves.push({ x: n.x, y: n.y, r0: n.r, t: 0, k: Math.min(1, 0.3 + Math.log10(Math.max(10, v)) / 7), c: dir > 0 ? this.C.down : this.C.up, liq: true }); }
  }
  wave(n, up, k) { if (this.waves.length < 90) this.waves.push({ x: n.x, y: n.y, r0: n.r || 20, t: 0, k, c: up ? this.C.up : this.C.down }); }
  state(s) {
    this.eq = s.fund.eq; this.start = s.fund.start; const seen = new Set(), busy = new Set();
    const add = (key, o) => { seen.add(key); let b = this.bees.get(key); if (!b) { const from = this.bees.get('h' + o.id); b = { x: from?.x ?? this.cx + (Math.random() - 0.5) * 40, y: from?.y ?? this.cy + (Math.random() - 0.5) * 40, a: Math.random() * TAU, ph: Math.random() * TAU, sp: 0.6 + Math.random() * 0.5, or: Math.random() }; this.bees.set(key, b); } Object.assign(b, o); };
    // rynki spoza stałej listy pojawiają się na mapie tylko na czas pozycji
    const guests = [...new Set(s.pos.filter(p => !p.port).map(p => p.sym))].filter(x => !this.nodes[x]?.fixed), old = Object.values(this.nodes).filter(n => !n.fixed).map(n => n.sym);
    if (guests.join() !== old.join()) { for (const x of old) if (!guests.includes(x)) delete this.nodes[x]; let i = Object.values(this.nodes).filter(n => n.fixed).length; for (const x of guests) this.nodes[x] = { ...(this.nodes[x] || { sym: x, name: x.replace(/^10+(?=[A-Z])/, '').replace(/USDT$/, ''), flow: [1, 1], px: 0, ch: 0, vol: 0 }), i: i++ }; this.N = i; this.place(); }
    this.total = 0;
    this.port = s.pos.filter(p => p.port && p.fund);
    // Hexa to jeden robot, choć ma trzy portfele
    for (const [id, name, ids = [id]] of [['KOMPAS', 'Kompas'], ['GIELDA', 'Giełda'], ['DOPLATY', 'Dopłaty'], ['ZMIANA', 'Zmiana opłat'], ['POPYT', 'Popyt'], ['RAZEM', 'Zespół portfeli'], ['RAZEM4', 'Zespół w ratach'], ['RAZEM5', 'Zespół bez starych trendów'], ['RAZEM6', 'Kwartet'], ...this.hexa?.() ? [['RAZEM7', 'Hexa', ['RAZEM7', 'SNAJPER', 'ARBITRAZ']]] : [['RAZEM7', 'Kwartet Plus'], ['SNAJPER', 'Snajper 7 z 8'], ['ARBITRAZ', 'Arbitraż opłat']], ['RATY', 'Kompas w ratach'], ['WIATR', 'Kompas z zaworem'], ['SWIEZY', 'Kompas bez starych trendów'], ['SKOK', 'Kompas łapiący skoki'], ['STRAZ', 'Kompas pilnujący zysku'], ['POLOWA', 'Kompas sprzedający pół skoku'], ['ROWNY', 'Kompas przycinający'], ['LAB', 'Laboratorium']]) { const L = s.pos.filter(p => ids.includes(p.id)); if (L.length) add('h' + id, { id, name, node: null, dir: 0, port: L, fund: L.some(p => p.fund) ? 1 : 0, pos: null }); }
    for (const p of s.pos) { if (p.port) continue; busy.add(p.id); this.total += p.fund; add('p' + p.key, { id: p.id, name: p.name, node: p.sym, dir: p.dir, fund: p.fund, pnl: p.pnl, sPnl: p.sPnl, pos: p }); }
    for (const a of s.agents) if (a.status !== 'emeryt' && !busy.has(a.id)) add('h' + a.id, { id: a.id, name: a.name, node: null, dir: 0, fund: a.status === 'fundusz' ? 1 : 0, agent: a, pos: null });
    for (const k of this.bees.keys()) if (!seen.has(k)) this.bees.delete(k);
    if (this.still && this.w) this.frame(performance.now());
  }
  hit() {
    if (!this.mouse) return null; const [x, y] = this.mouse; let best = Math.hypot(this.cx - x, this.cy - y) < this.R ? { core: true } : null, bd = 18;
    for (const b of this.bees.values()) { const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = { bee: b }; } }
    if (!best?.bee) for (const n of Object.values(this.nodes)) if (Math.hypot(n.x - x, n.y - y) < n.r + 6) best = { node: n };
    return best;
  }
  frame(t) {
    if (!this.N || !this.R || !this.look) return;
    const { f, w, h, cx, cy, R, calm } = this, dt = Math.min(0.4, (t - (this.pt || t)) / 1000); this.pt = t;
    if (this.still || !this.bt || t - this.bt >= BACK - 60) { this.bt = t; this.back(); }
    f.clearRect(0, 0, w, h);
    // fale transakcji
    this.waves = this.waves.filter(v => (v.t += dt / (v.liq ? 1.5 : 1.1)) < 1);
    if (!calm) for (const v of this.waves) { const e = 1 - (1 - v.t) ** 3; disc(f, v.x, v.y, v.r0 + e * (18 + 95 * v.k)); if (v.liq) { f.fillStyle = rgba(v.c, 0.28 * (1 - v.t)); f.fill(); } f.strokeStyle = rgba(v.c, (1 - v.t) * (0.3 + 0.6 * v.k)); f.lineWidth = v.liq ? 4 : 1 + 2.5 * v.k; f.stroke(); }
    this.queen(t);
    // roboty
    const hov = this.hit();
    for (const e of this.bees.values()) {
      const n = e.node && this.nodes[e.node]; let tx, ty; if (!Number.isFinite(e.x + e.y)) { e.x = cx; e.y = cy; }
      if (n) { if (!calm) e.a += dt * e.dir * (0.75 + 0.5 * e.sp); const r = n.r + 14 + e.or * (this.N > 12 ? 14 : 24); tx = n.x + r * Math.cos(e.a); ty = n.y + r * Math.sin(e.a); }
      else { if (!calm) e.a += dt * 0.22 * e.sp * (e.or > 0.5 ? 1 : -1); const r = R * 1.28 + e.or * R * 0.55 + (calm ? 0 : 7 * Math.sin(t / 900 + e.ph)); tx = cx + r * Math.cos(e.a); ty = cy + r * Math.sin(e.a) * 0.92; }
      const k = calm ? 1 : 1 - Math.exp(-dt * 2.6), ox = e.x, oy = e.y; e.x += (tx - e.x) * k; e.y += (ty - e.y) * k;
      this.bot(e, t, hov?.bee === e, e.x - ox, e.y - oy);
    }
    this.fg.style.cursor = hov ? 'pointer' : ''; if (this.mouse) this.onHover(hov, this.mouse);
  }
  // Nieruchome tło
  back() {
    const { b: f, C, w, h, cx, cy } = this; f.clearRect(0, 0, w, h);
    // nici od ula do rynków, na których fundusz ma pieniądze
    const load = {}; for (const e of this.bees.values()) if (e.pos && e.fund) { (load[e.node] ||= [0, 0])[0] += e.fund; load[e.node][1] += e.fund * e.dir; }
    for (const p of this.port || []) { (load[p.sym] ||= [0, 0])[0] += p.fund; load[p.sym][1] += p.fund * p.dir; }
    for (const s in load) { const n = this.nodes[s], [g, net] = load[s]; if (!n) continue; f.strokeStyle = rgba(net >= 0 ? C.up : C.down, 0.5); f.lineWidth = Math.min(9, 1 + 14 * g / Math.max(1, this.eq)); f.setLineDash([3, 9]); f.beginPath(); f.moveTo(cx, cy); f.lineTo(n.x, n.y); f.stroke(); f.setLineDash([]); }
    // rynki
    f.textAlign = 'center';
    for (const n of Object.values(this.nodes)) {
      const many = this.N > 12; n.r = many ? Math.max(23, Math.min(w, h) * 0.024 + 5 * Math.log10(1 + n.vol / 2e7)) : Math.max(21, Math.min(w, h) * 0.034 + 5.5 * Math.log10(1 + n.vol / 2e7)); const share = n.flow[0] / (n.flow[0] + n.flow[1]);
      disc(f, n.x, n.y, n.r); f.fillStyle = C.panel; f.fill(); f.strokeStyle = n.fixed ? C.line : C.honey; f.lineWidth = 1.5; f.stroke();
      const a0 = -Math.PI / 2, rr = n.r + 7; f.lineWidth = 3; f.lineCap = 'butt';
      f.strokeStyle = C.up; f.beginPath(); f.arc(n.x, n.y, rr, a0 + 0.06, a0 + TAU * share - 0.06); f.stroke(); f.strokeStyle = C.down; f.beginPath(); f.arc(n.x, n.y, rr, a0 + TAU * share + 0.06, a0 + TAU - 0.06); f.stroke();
      f.fillStyle = C.ink; f.font = `700 ${many ? Math.min(14, Math.max(10, n.r * 1.7 / n.name.length + 2)) : 15}px Saira`; f.fillText(this.fmt.name(n.name), n.x, n.y + (many ? 0 : 5));
      if (many) { f.font = '400 10.5px Spline'; f.fillStyle = n.ch >= 0 ? C.upt : C.downt; f.fillText(n.px ? this.fmt.pct(n.ch) : '', n.x, n.y + 13); continue; }
      f.font = '400 12.5px Spline'; f.fillText(n.px ? this.fmt.px(n.px) : '', n.x, n.y + n.r + 24); f.fillStyle = C.dim; f.font = '400 12px Spline'; f.fillText(n.px ? this.fmt.pct(n.ch) + ' / 24 h' : '', n.x, n.y + n.r + 39);
    }
    this.core();
  }
  bot(e, t, hot, vx, vy) {
    const C = this.C, f = this.f, s = (e.fund ? 9.5 + (e.pos ? Math.min(6, 11 * e.fund / Math.max(1, this.eq)) : e.port ? 4 : 0) : 7.5) * (hot ? 1.35 : 1), v = Math.hypot(vx, vy), p = (t / 1000 + e.ph * 2) % (3.2 + e.or * 3);
    const res = e.pos ? (e.fund ? e.pnl : e.sPnl) : 0;
    const way = v > 0.05 ? Math.round(Math.atan2(vy, vx) / (TAU / 8)) : null, pic = this.pic(Math.round(s), EAR[e.id] || C.honey, e.dir > 0 ? '#5fe3c8' : e.dir < 0 ? '#ff8093' : '#eaf6ff', res > 0 ? 1 : res < 0 ? -1 : 0, way, this.calm || p > 0.16 ? 1 : 0.1, !e.fund), z = pic.width / this.d;
    f.drawImage(pic, e.x - z / 2, e.y - z / 2, z, z);
    if (hot) { f.strokeStyle = C.ink; f.lineWidth = 1.5; disc(f, e.x, e.y, s * 1.75); f.stroke(); }
  }
  // Robota rysujemy raz, a potem tylko wklejamy gotowy obrazek
  pic(s, ear, eye, mood, way, blink, ghost) {
    const k = [s, ear, eye, mood, way, blink, ghost].join(); let c = this.pics.get(k); if (c) return c; if (this.pics.size > 800) this.pics.clear();
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(2.8 * s * this.d); const g = c.getContext('2d'); g.scale(this.d, this.d); const m = c.width / this.d / 2; robot(g, m, m, s, { ear, eye, mood, look: way == null ? [0, 0] : [Math.cos(way * TAU / 8), Math.sin(way * TAU / 8)], blink, ghost }); this.pics.set(k, c); return c;
  }
  /** Rdzeń: Królowa, a wokół niej wskaźnik kapitału (pół okręgu to start) */
  core() {
    const { b: f, C, cx, cy, R } = this; this.shown = this.eq; const lvl = Math.max(0.02, Math.min(1, 0.5 + (this.eq / this.start - 1) * 2.5)), a0 = -Math.PI / 2;
    const g = f.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); g.addColorStop(0, '#1b2130'); g.addColorStop(1, '#0b0d12'); disc(f, cx, cy, R); f.fillStyle = g; f.fill();
    f.lineWidth = 1; f.strokeStyle = rgba(C.ai, 0.4); f.setLineDash([2, 10]); disc(f, cx, cy, R * 1.13); f.stroke(); f.strokeStyle = rgba(C.honey, 0.35); f.setLineDash([R * 0.5, R * 0.9]); disc(f, cx, cy, R * 1.2); f.stroke(); f.setLineDash([]);
    f.lineWidth = 5; f.strokeStyle = C.line; disc(f, cx, cy, R); f.stroke(); f.lineCap = 'round'; f.strokeStyle = C.honey; f.beginPath(); f.arc(cx, cy, R, a0, a0 + TAU * lvl); f.stroke(); f.lineCap = 'butt';
    f.strokeStyle = C.dim; f.lineWidth = 2; f.beginPath(); f.moveTo(cx, cy + R - 6); f.lineTo(cx, cy + R + 6); f.stroke();
    f.textAlign = 'center'; f.fillStyle = C.ink; f.font = `500 ${Math.round(R * 0.24)}px Spline`; f.fillText(this.fmt.usd0(this.shown), cx, cy + R * 0.44); f.fillStyle = this.eq >= this.start ? C.upt : C.downt; f.font = `500 ${Math.max(12, Math.round(R * 0.15))}px Spline`; f.fillText(this.fmt.pct(this.eq / this.start - 1, 2), cx, cy + R * 0.66);
  }
  queen(t) {
    const { f, C, cx, cy, R } = this, T = this.calm ? 0 : t / 1000;
    const m = this.mouse, d = m ? Math.hypot(m[0] - cx, m[1] - cy) || 1 : 1, look = m ? [(m[0] - cx) / d, (m[1] - cy) / d] : [Math.sin(T * 0.5), Math.sin(T * 0.31) * 0.6], p = T % 4.6;
    robot(f, cx, cy - R * 0.2 + 2.5 * Math.sin(T * 1.3), R * 0.36, { ear: C.ai, eye: '#d9ccff', look, blink: this.calm || p > 0.16 ? 1 : 0.1, crown: true, tilt: 0.03 * Math.sin(T * 0.8) });
  }
}
