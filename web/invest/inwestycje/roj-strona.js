// Bogatszy rój, tylko na usekaelia.xyz. Na komputerze z botem ten plik się nie ładuje i mapa jest celowo oszczędna (web/swarm.js).
// Każdy ruch coś znaczy: licznik to konto, punkty na niciach to zysk albo strata pozycji, fioletowy łuk to czas do następnego układu.
import { EN } from './i18n.js';
const TAU = Math.PI * 2, H4 = 144e5, LATE = 24e4, SHOW = 7000, UP = '−', MONO = 'Spline';
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const group = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, EN ? ',' : '\u00a0'), money = (v, d = 0, plus = false) => { const [a, b] = Math.abs(v).toFixed(d).split('.'), s = group(a) + (b ? (EN ? '.' : ',') + b : ''), z = +Math.abs(v).toFixed(d) === 0 ? '' : v < 0 ? UP : plus ? '+' : ''; return z + (EN ? '$' + s : s + '\u00a0$'); };
export const next = now => (Math.floor((now - LATE) / H4) + 1) * H4 + LATE;
export const left = ms => { const s = Math.max(0, Math.floor(ms / 1000)), p = x => String(x).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
// Licznik jak w samochodzie: wyższa cyfra rusza dopiero wtedy, gdy niższa przechodzi z 9 na 0
export function wheels(v, n) { const out = []; let x = Math.max(0, v), roll = x - Math.floor(x); x = Math.floor(x); for (let i = 0; i < n; i++) { const d = x % 10; out.unshift([d, roll]); roll = d === 9 ? roll : 0; x = Math.floor(x / 10); } return out; }

// Droga licznika do nowej kwoty. Konto ma ułamki centa, a licznik musi stanąć na pełnym cencie, bo inaczej ostatnia cyfra wisi w pół obrotu.
export function travel(ms = 800) {
  let from = 0, to = null, t0 = 0, at = 0;
  return (eq, t) => { const aim = Math.round(eq * 100) / 100; if (to === null) { from = at = aim * 0.985; to = aim; t0 = t; } else if (aim !== to) { from = at; to = aim; t0 = t; } const q = Math.min(1, Math.max(0, (t - t0) / ms)); return at = q >= 1 ? to : from + (to - from) * (1 - (1 - q) ** 3); };
}

export function enrich(s, { S, coin, stage }) {
  if (s.still) return null; // kto prosi system o mniej ruchu, widzi spokojną wersję
  const base = { frame: s.frame.bind(s), back: s.back.bind(s), queen: s.queen.bind(s), place: s.place.bind(s), hit: s.hit.bind(s), state: s.state.bind(s), tick: s.tick.bind(s) }, small = matchMedia('(max-width:1180px)');
  const ride = travel(); let cap = small.matches ? 30 : 60, cost = 4, bad = 0, seen = true, last = 0, shown = 0, lvl = 0, goal = 0, pops = [], sent = 0, bursts = [], held = [], at = 0, since = 0, pick = null;
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; }).observe(stage);
  s.rate = () => !s.on || !s.look || document.hidden || !seen ? 1 : performance.now() - s.seen > 600_000 ? 15 : cap >= 60 ? 250 : cap >= 30 ? 45 : 18;

  let lite = null;
  // Na dużym ekranie mapa kończy się wyżej, żeby ramka w rogu nie zasłaniała monet
  const lay = () => { const h = s.h; if (!small.matches && h > 640) s.h = h - (s.w < 700 ? 128 : 104); try { base.place(); } finally { s.h = h; } };
  s.place = () => { lay(); lite = null; if (tight()) lighten(); };
  // Telefon: tylko 14 monet z największymi pieniędzmi i po dwa roboty przy każdej, żeby dało się coś przeczytać
  const tight = () => s.w < 620;
  function lighten() {
    const L = held.slice(0, 14).map(h => h.n); if (L.length < 4) { lite = null; return; } const nodes = Object.fromEntries(L.map(n => [n.sym, n])), k = Object.keys(nodes).sort().join();
    if (lite?.k !== k || lite.w !== s.w || lite.h !== s.h) { const all = s.nodes, N = s.N, i = L.map(n => n.i); L.forEach((n, j) => { n.i = j; }); s.nodes = nodes; s.N = L.length; try { lay(); s.R = Math.max(s.R, Math.min(56, s.w * 0.15)); } finally { L.forEach((n, j) => { n.i = i[j]; }); s.nodes = all; s.N = N; } }
    const n = {}, bees = new Map(); for (const [key, b] of [...s.bees].sort((a, b) => (b[1].fund || 0) - (a[1].fund || 0))) { if (b.node ? !nodes[b.node] : !b.port && !b.fund) continue; const x = b.node || 'dom'; if ((n[x] = (n[x] || 0) + 1) <= (b.node ? 2 : 6)) bees.set(key, b); } lite = { k, w: s.w, h: s.h, nodes, bees };
  }
  const thin = f => (...a) => { if (!tight() || !lite) return f(...a); const { nodes, bees, N } = s; s.nodes = lite.nodes; s.bees = lite.bees; s.N = Object.keys(lite.nodes).length; try { return f(...a); } finally { s.nodes = nodes; s.bees = bees; s.N = N; } };
  s.hit = thin(base.hit); s.state = d => { base.state(d); if (tight()) { money2map(); lighten(); } };

  // ---------- podpis w rogu: po kolei, dlaczego główna strategia trzyma każdą monetę ----------
  const box = document.createElement('div'); box.className = 'rojopis'; box.dataset.raw = ''; box.hidden = true;
  const place = () => { if (small.matches) stage.after(box); else stage.append(box); cap = Math.min(cap, small.matches ? 30 : 60); s.place(); }; small.addEventListener('change', place); place();
  const key = stage.querySelector('.key ul'); if (key) key.insertAdjacentHTML('beforeend', (EN ? ['<b>Dots on the threads</b> flow to the Queen when a position earns and away from her when it loses. More dots mean more money.', '<b>The violet arc</b> counts down to the next layout, the marks inside are the account scale and the white one is the Autopilot goal.', '<b>The box in the corner</b> shows, one by one, why Quartet Plus holds a coin.'] : ['<b>Punkty na niciach</b> płyną do Królowej, gdy pozycja zarabia, a od niej, gdy traci. Więcej punktów to więcej pieniędzy.', '<b>Fioletowy łuk</b> odlicza czas do następnego układu, kreski w środku to skala konta, a biała to cel Autopilota.', '<b>Ramka w rogu</b> pokazuje po kolei, dlaczego Kwartet trzyma daną monetę.']).map(x => `<li data-raw>${x}</li>`).join(''));
  function caption(now) {
    const L = held.filter((h, i) => S.powod?.(h.leg) && (i < 14 || !tight())); if (!L.length || !s.on || !s.look) { box.hidden = true; pick = null; return; }
    if (!pick || now - since > SHOW || !held.some(h => h.n === pick.n)) { at = pick ? (at + 1) % L.length : 0; pick = L[at % L.length]; since = now; } else pick = held.find(h => h.n === pick.n) || pick;
    const w = S.powod(pick.leg), k = [pick.n.sym, w?.text, Math.round(pick.g), pick.pnl.toFixed(2)].join(); if (k === caption.k) return; const fresh = caption.sym !== pick.n.sym; caption.k = k; caption.sym = pick.n.sym; box.hidden = false;
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    if (fresh) { box.innerHTML = `<p class="kto"><span class="${pick.dir > 0 ? 'pos' : 'neg'}">${pick.dir > 0 ? '▲' : '▼'}</span> <b>${esc(coin(pick.n.sym))}</b> <span class="ile"></span> <span class="wyn"></span>${w.dots}</p><p class="co">${esc(w.text)}</p><i class="czas"></i>`; box.classList.remove('nowy'); void box.offsetWidth; box.classList.add('nowy'); } else box.querySelector('.co').textContent = w.text;
    box.querySelector('.ile').textContent = money(pick.g); const p = box.querySelector('.wyn'); p.textContent = money(pick.pnl, 2, true); p.className = 'wyn ' + (pick.pnl >= 0 ? 'pos' : 'neg');
  }

  // Pieniądze na mapie: jedna moneta to jedna nić, także gdy gra idzie przez parę w USDC
  const node = sym => s.nodes[sym] || s.nodes[String(sym).replace(/USDC$/, 'USDT')];
  function money2map() {
    const M = new Map(); for (const p of s.port || []) { const n = node(p.sym); if (!n) continue; const m = M.get(n) || { n, g: 0, net: 0, pnl: 0, leg: p }; m.g += p.fund; m.net += p.fund * p.dir; m.pnl += p.pnl; if (p.fund > m.leg.fund) m.leg = p; M.set(n, m); }
    held = [...M.values()].map(m => ({ ...m, dir: Math.sign(m.net) || 1 })).sort((a, b) => b.g - a.g);
  }
  s.back = () => { const p = s.port; s.port = []; try { base.back(); } finally { s.port = p; } if (!tight()) money2map(); caption(performance.now()); };
  s.tick = d => { const was = {}; for (const x in d.p) was[x] = s.nodes[x]?.px; base.tick(d); const now = performance.now(); for (const x in was) { const n = s.nodes[x], r = was[x] ? n.px / was[x] - 1 : 0; if (n && Math.abs(r) > 4e-5) n.fl = { t: now, up: r > 0, k: Math.min(1, Math.abs(r) / 6e-4) }; } };

  // ---------- rdzeń: tarcza, skala, licznik ----------
  s.core = () => { const { b: f, cx, cy, R } = s, g = f.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); g.addColorStop(0, '#1d2436'); g.addColorStop(1, '#0a0c11'); f.beginPath(); f.arc(cx, cy, R, 0, TAU); f.fillStyle = g; f.fill(); };
  const arc = (f, r, a, b, w, c) => { f.beginPath(); f.arc(s.cx, s.cy, r, a, b); f.lineWidth = w; f.strokeStyle = c; f.stroke(); };
  function threads(t) {
    const { f, C, cx, cy, R } = s, top = held[0]?.g || 1;
    for (const h of held) {
      if (!s.nodes[h.n.sym]) continue; const { n } = h, dx = n.x - cx, dy = n.y - cy, d = Math.hypot(dx, dy) || 1, a = R * 1.3, b = d - n.r - 12; if (b <= a) continue; const ux = dx / d, uy = dy / d, on = pick?.n === n, c = h.dir > 0 ? C.up : C.down, flow = h.pnl >= 0 ? C.up : C.down, k = h.g / top;
      f.beginPath(); f.moveTo(cx + ux * a, cy + uy * a); f.lineTo(cx + ux * b, cy + uy * b); f.strokeStyle = rgba(c, on ? 0.55 : 0.2); f.lineWidth = on ? 2 : 1; f.stroke();
      if (cap < 30) continue; const N = 2 + Math.round((on ? 9 : 5) * k), v = 0.09 + 0.07 * k; f.lineCap = 'round';
      for (let i = 0; i < N; i++) { let u = (t / 1000 * v + i / N + n.i * 0.37) % 1; const q = h.pnl >= 0 ? 1 - u : u, z = a + (b - a) * q, tail = (h.pnl >= 0 ? 1 : -1) * 9, fade = Math.min(1, 6 * u, 6 * (1 - u)); f.beginPath(); f.moveTo(cx + ux * (z + tail), cy + uy * (z + tail)); f.lineTo(cx + ux * z, cy + uy * z); f.strokeStyle = rgba(flow, 0.75 * fade); f.lineWidth = 1.4 + 1.6 * k; f.stroke(); }
      f.lineCap = 'butt';
    }
  }
  function dial(t, dt) {
    const { f, C, cx, cy, R } = s, a0 = -Math.PI / 2, now = Date.now(), want = Math.max(0.02, Math.min(1, 0.5 + (s.eq / s.start - 1) * 2.5));
    shown = ride(s.eq, t); lvl += (want - lvl) * (1 - Math.exp(-dt * 2.4)); s.shown = shown;
    // przemiatanie: Królowa ogląda rynki po kolei
    if (cap >= 60) { const g = f.createConicGradient(t / 2600 % TAU, cx, cy); g.addColorStop(0, rgba(C.ai, 0)); g.addColorStop(0.86, rgba(C.ai, 0)); g.addColorStop(1, rgba(C.ai, 0.09)); f.fillStyle = g; f.beginPath(); f.arc(cx, cy, Math.min(s.w, s.h) * 0.52, 0, TAU); f.arc(cx, cy, R * 1.3, 0, TAU, true); f.fill(); }
    // obracające się pierścienie i skala
    f.setLineDash([2, 10]); f.lineDashOffset = -t / 90; arc(f, R * 1.12, 0, TAU, 1, rgba(C.ai, 0.45)); f.setLineDash([R * 0.5, R * 0.757]); f.lineDashOffset = t / 45; arc(f, R * 1.2, 0, TAU, 1, rgba(C.honey, 0.4)); f.setLineDash([]); f.lineDashOffset = 0;
    f.lineWidth = 1; for (let i = 0; i < 60; i++) { const a = a0 + TAU * i / 60, q = i % 15 ? i % 5 ? 0.955 : 0.93 : 0.9, lit = i / 60 <= lvl; f.beginPath(); f.moveTo(cx + R * 0.975 * Math.cos(a), cy + R * 0.975 * Math.sin(a)); f.lineTo(cx + R * q * Math.cos(a), cy + R * q * Math.sin(a)); f.strokeStyle = lit ? rgba(C.honey, 0.6) : rgba(C.dim, 0.35); f.stroke(); }
    arc(f, R, 0, TAU, 5, C.line); f.lineCap = 'round'; arc(f, R, a0, a0 + TAU * lvl, 5, C.honey); f.lineCap = 'butt';
    const hx = cx + R * Math.cos(a0 + TAU * lvl), hy = cy + R * Math.sin(a0 + TAU * lvl), p = 0.5 + 0.5 * Math.sin(t / 420); f.beginPath(); f.arc(hx, hy, 9 + 5 * p, 0, TAU); f.fillStyle = rgba(C.honey, 0.22 * (1 - 0.5 * p)); f.fill(); f.beginPath(); f.arc(hx, hy, 4.5, 0, TAU); f.fillStyle = '#ffe9d2'; f.fill();
    // cel Autopilota na skali
    const to = S.pilot?.goal?.to; goal = to ? 0.5 + (to / s.start - 1) * 2.5 : 0; if (goal > 0 && goal < 1) { const a = a0 + TAU * goal; f.beginPath(); f.moveTo(cx + R * 0.93 * Math.cos(a), cy + R * 0.93 * Math.sin(a)); f.lineTo(cx + R * 1.07 * Math.cos(a), cy + R * 1.07 * Math.sin(a)); f.lineWidth = 2.5; f.strokeStyle = C.ink; f.stroke(); }
    // do następnego układu
    const N = next(now), done = 1 - Math.min(1, (N - now) / H4); arc(f, R * 1.27, 0, TAU, 2, rgba(C.ai, 0.12)); arc(f, R * 1.27, a0, a0 + TAU * done, 2, rgba(C.ai, 0.85));
    return N - now;
  }
  function counter(rest) {
    const { f, C, cx, cy, R } = s, whole = Math.max(4, String(Math.floor(Math.max(shown, s.eq))).length), W = wheels(Math.round(shown * 1e6) / 1e4, whole + 2), fs = Math.round(R * (R < 80 ? 0.24 : 0.205)), cents = R >= 80, seq = [];
    if (EN) seq.push('$'); for (let i = 0; i < whole; i++) { if (i && (whole - i) % 3 === 0) seq.push(EN ? ',' : ' '); seq.push(W[i]); } if (cents) seq.push(EN ? '.' : ',', W[whole], W[whole + 1]); if (!EN) seq.push(' ', '$');
    f.font = `500 ${fs}px ${MONO}`; f.textAlign = 'center'; const cw = f.measureText('0').width, wide = c => c === '.' || c === ',' ? cw * 0.55 : c === ' ' ? cw * 0.4 : cw, total = seq.reduce((a, c) => a + wide(c), 0), y = cy + R * 0.44, hh = fs * 1.16; let x = cx - total / 2;
    f.save(); f.beginPath(); f.rect(cx - total / 2 - 2, y - fs * 0.86, total + 4, fs * 1.1); f.clip(); f.fillStyle = C.ink;
    for (const c of seq) { const w = wide(c), m = x + w / 2; if (Array.isArray(c)) { f.fillText(c[0], m, y - hh * c[1]); if (c[1] > 0.01) f.fillText((c[0] + 1) % 10, m, y - hh * c[1] + hh); } else if (c !== ' ') f.fillText(c, m, y); x += w; } f.restore();
    const g = shown / s.start - 1; f.fillStyle = g >= 0 ? C.upt : C.downt; f.font = `500 ${Math.max(12, Math.round(R * 0.14))}px ${MONO}`; f.fillText(s.fmt.pct(g, 2), cx, cy + R * (R < 80 ? 0.72 : 0.635));
    if (R >= 80) { f.fillStyle = C.dim; f.font = `400 ${Math.max(10, Math.round(R * 0.088))}px ${MONO}`; f.fillText((EN ? 'layout in ' : 'układ za ') + left(rest), cx, cy + R * 0.79); }
  }
  // Zmiana konta odrywa się od licznika i gaśnie
  function changes(dt) {
    const { f, C, cx, cy, R } = s; if (!sent) sent = s.eq; const d = s.eq - sent; if (Math.abs(d) >= 0.05 && !pops.length) { pops.push({ v: d, t: 0 }); sent = s.eq; }
    pops = pops.filter(p => (p.t += dt / 1.7) < 1); for (const p of pops) { const e = 1 - (1 - p.t) ** 3; const y = cy - R * (1.36 + 0.24 * e), z = money(p.v, 2, true); f.globalAlpha = Math.min(1, 3 * (1 - p.t)); f.font = `500 ${Math.max(12, Math.round(R * 0.13))}px ${MONO}`; f.textAlign = 'center'; const W = f.measureText(z).width + 16; f.beginPath(); f.roundRect(cx - W / 2, y - 15, W, 22, 4); f.fillStyle = rgba(C.panel, 0.9); f.fill(); f.fillStyle = p.v > 0 ? C.upt : C.downt; f.fillText(z, cx, y + 1); f.globalAlpha = 1; }
  }
  s.queen = t => {
    const dt = Math.min(0.1, (t - (last || t)) / 1000); last = t; threads(t); const rest = dial(t, dt), free = !s.mouse && pick; if (free) s.mouse = [pick.n.x, pick.n.y]; try { base.queen(t); } finally { if (free) s.mouse = null; } counter(rest); s.gdt = dt;
  };

  // ---------- nad robotami: migotanie cen, celownik, kwoty, transakcje ----------
  function over(t, dt) {
    const { f, C, cx, cy, w } = s, now = performance.now(), slim = tight();
    for (const n of Object.values(s.nodes)) if (n.fl && n.r) { const q = (now - n.fl.t) / 700; if (q >= 1) { n.fl = null; continue; } f.beginPath(); f.arc(n.x, n.y, n.r - 1, 0, TAU); f.fillStyle = rgba(n.fl.up ? C.up : C.down, 0.3 * n.fl.k * (1 - q)); f.fill(); }
    if (pick && pick.n.r) { const { n } = pick, q = Math.min(1, (now - since) / 450), r = n.r + 34 + 26 * (1 - q) ** 2, a = t / 1500; f.lineWidth = 2; f.strokeStyle = rgba(C.ink, 0.8 * q); for (let i = 0; i < 4; i++) { f.beginPath(); f.arc(n.x, n.y, r, a + i * TAU / 4, a + i * TAU / 4 + 0.55); f.stroke(); } }
    f.textAlign = 'center'; f.font = `500 ${slim ? 10 : 11.5}px ${MONO}`;
    for (const h of held) { const { n } = h; if (!n.r || slim && !s.nodes[n.sym]) continue; const a = slim ? '' : (h.dir > 0 ? '▲ ' : '▼ ') + money(h.g) + '  ', b = money(n.sp = n.sp == null || Math.abs(h.pnl - n.sp) < 0.005 ? h.pnl : n.sp + (h.pnl - n.sp) * (1 - Math.exp(-dt * 5)), 2, true), wa = a ? f.measureText(a).width : 0, wb = f.measureText(b).width, W = wa + wb + 14, x = Math.min(w - W / 2 - 4, Math.max(W / 2 + 4, n.x)), y = Math.min(s.h - 14, n.y + n.r + (slim ? 15 : 20)), on = pick?.n === n; f.beginPath(); f.roundRect(x - W / 2, y - 10, W, 19, 4); f.fillStyle = rgba(C.panel, 0.93); f.fill(); f.lineWidth = 1; f.strokeStyle = on ? rgba(C.ink, 0.7) : rgba(h.dir > 0 ? C.up : C.down, 0.45); f.stroke(); f.textAlign = 'left'; f.fillStyle = C.ink; if (a) f.fillText(a, x - W / 2 + 7, y + 4); f.fillStyle = h.pnl >= 0 ? C.upt : C.downt; f.fillText(b, x - W / 2 + 7 + wa, y + 4); f.textAlign = 'center'; }
    changes(dt); bursts = bursts.filter(b => (b.t += dt / 1.3) < 1); for (const b of bursts) { const q = 1 - (1 - Math.min(1, b.t * 1.5)) ** 3, u = b.out ? q : 1 - q, x = cx + (b.n.x - cx) * u, y = cy + (b.n.y - cy) * u, r = 5 + 26 * Math.max(0, b.t - 0.55); f.beginPath(); f.arc(x, y, r, 0, TAU); f.fillStyle = rgba(b.c, 0.85 * (1 - b.t)); f.fill(); if (b.txt) { f.fillStyle = b.c; f.globalAlpha = 1 - b.t; f.font = `500 13px ${MONO}`; f.fillText(b.txt, b.n.x, b.n.y - b.n.r - 22 - 16 * b.t); f.globalAlpha = 1; } }
  }
  const draw = thin(t => { base.frame(t); over(t, s.gdt || 0); });
  s.frame = t => {
    if (!seen || !s.N || !s.R || !s.look) return; const t0 = performance.now(); if (s.bt && t - s.bt > 250) s.bt = 0; draw(t);
    // Słabszy komputer albo telefon: najpierw mniej klatek, potem mniej ozdób
    cost += (performance.now() - t0 - cost) * 0.05; if (cost > (cap >= 60 ? 7 : 14)) { if (++bad > 90) { cap = cap >= 60 ? 30 : 15; bad = 0; } } else bad = 0;
  };
  return {
    // Prawdziwe otwarcia i zamknięcia pozycji z pieniędzmi
    entry: d => { const n = node(d.sym); if (n?.r && d.id === S.kompas?.lead?.id && bursts.length < 12) bursts.push({ n, t: 0, out: true, c: d.dir > 0 ? s.C.up : s.C.down }); },
    trade: d => { const n = node(d.sym); if (n?.r && d.net != null && bursts.length < 12) bursts.push({ n, t: 0, out: false, c: d.net >= 0 ? s.C.up : s.C.down, txt: money(d.net, 2, true) }); },
    get info() { return { cap, cost: +cost.toFixed(2), held: held.length, shown, pick: pick?.n.sym, bursts: bursts.length }; },
  };
}
