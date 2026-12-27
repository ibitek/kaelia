// Podgląd tylko do odczytu: co pół minuty pobiera ostatni stan i go rysuje. Nic nie wysyła.
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = (x, d = 0) => { const s = Math.abs(x).toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }); return (x < 0 && /[1-9]/.test(s) ? '−' : '') + s; }, usd = (x, d = 0) => num(x, d) + ' $', plus = (x, d = 2) => (x > 0 ? '+' : '') + usd(x, d), cls = x => x > 0.004 ? 'pos' : x < -0.004 ? 'neg' : '';
const hour = t => new Date(t).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }), when = t => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) + ', ' + hour(t), days = n => n === 1 ? '1 dzień' : `${n} dni`;
let last = null, sig = '';

function chart(C, start) {
  const W = Math.max(320, Math.min(760, $('#chart').clientWidth || 720)), H = W < 500 ? 250 : 300, L = 62, R = 8, T = 12, B = 28, all = C.flatMap(p => [p[1], p[2]]).filter(Number.isFinite).concat(start), pad = Math.max(5, (Math.max(...all) - Math.min(...all)) * 0.08), lo = Math.min(...all) - pad, hi = Math.max(...all) + pad, t0 = C[0][0], t1 = Math.max(C.at(-1)[0], t0 + 1);
  const X = t => L + (t - t0) / (t1 - t0) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B), gap = Math.max(20 * 60_000, 6 * (C.at(-1)[0] - t0) / C.length), holes = C.flatMap((p, i) => i && p[0] - C[i - 1][0] > gap ? [[C[i - 1][0], p[0]]] : []), path = k => { let s = '', pen = false, was = t0; for (const p of C) { if (p[0] - was > gap) pen = false; was = p[0]; if (!Number.isFinite(p[k])) { pen = false; continue; } s += `${pen ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[k]).toFixed(1)}`; pen = true; } return s; };
  const raw = (hi - lo) / 4, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(x => x * m).find(x => x >= raw), ticks = []; for (let v = Math.ceil(lo / st) * st; v < hi; v += st) ticks.push(v);
  $('#chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Wartość konta od ${when(t0)} do ${when(t1)}: teraz ${usd(C.at(-1)[1])}">${holes.map(([a, b]) => `<rect x="${X(a)}" y="${T}" width="${X(b) - X(a)}" height="${H - T - B}" fill="#14171d"/>${X(b) - X(a) > 74 ? `<text x="${(X(a) + X(b)) / 2}" y="${H - B - 10}" text-anchor="middle">bot spał</text>` : ''}`).join('')}${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#20252d"/><text x="${L - 9}" y="${Y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}<line x1="${L}" x2="${W - R}" y1="${Y(start)}" y2="${Y(start)}" stroke="#59616e" stroke-dasharray="3 5"/><path d="${path(2)}" fill="none" stroke="var(--btc)" stroke-width="1.8" stroke-linejoin="round"/><path d="${path(1)}" fill="none" stroke="var(--honey)" stroke-width="2.6" stroke-linejoin="round"/><g id="cross" hidden><line y1="${T}" y2="${H - B}" stroke="#9ea7b5" stroke-opacity=".5"/><circle r="4.5" fill="var(--honey)" stroke="var(--bg)" stroke-width="2"/></g><text x="${L}" y="${H - 6}">${when(t0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${when(t1)}</text></svg><div id="tip" hidden></div>`;
  const svg = $('#chart svg'), g = $('#cross'), tip = $('#tip'); g.style.display = 'none';
  svg.onpointermove = e => { const b = svg.getBoundingClientRect(), t = t0 + ((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (t1 - t0), p = C.reduce((a, q) => Math.abs(q[0] - t) < Math.abs(a[0] - t) ? q : a), x = X(p[0]); g.style.display = ''; g.firstChild.setAttribute('x1', x); g.firstChild.setAttribute('x2', x); g.lastChild.setAttribute('cx', x); g.lastChild.setAttribute('cy', Y(p[1])); tip.hidden = false; tip.innerHTML = `${when(p[0])}<br><span class="n">${usd(p[1], 2)}</span>${Number.isFinite(p[2]) ? `<br>w bitcoinie <span class="n">${usd(p[2])}</span>` : ''}`; const w = tip.offsetWidth, px = x / W * b.width; tip.style.left = Math.max(0, px > b.width / 2 ? px - w - 14 : px + 14) + 'px'; };
  svg.onpointerleave = () => { g.style.display = 'none'; tip.hidden = true; };
}

function draw(o) {
  const all = o.eq - o.start, bt = o.curve.at(-1)?.[2], P = o.pos, max = Math.max(1, ...P.map(p => p.usd)), open = P.reduce((s, p) => s + p.pnl, 0), use = o.long + o.short;
  $('#eq').textContent = usd(o.eq, 2); document.title = `${usd(o.eq)} · Kaelia Investments`;
  $('#sub').innerHTML = `Dziś <span class="n ${cls(o.day)}">${plus(o.day)}</span>, a od startu <span class="n ${cls(all)}">${plus(all)}</span>.`;
  $('#stats').innerHTML = [['Kwota na start', usd(o.start)], ['W grze teraz', `${usd(use)} (${num(100 * use / o.eq)}%)`], ['Wynik otwartych pozycji', plus(open), cls(open)], ['Prowizje i poślizg od startu', usd(o.fees, 2)]].map(([k, v, c]) => `<div><dt>${k}</dt><dd class="${c || ''}">${v}</dd></div>`).join('');
  $('#legend').innerHTML = `<span><i style="background:var(--honey)"></i>Kaelia</span>${Number.isFinite(bt) ? `<span><i style="background:var(--btc)"></i>Gdyby kupić bitcoina: ${usd(bt)}</span>` : ''}`;
  if (o.curve.length > 1) chart(o.curve, o.start);
  const side = (d, name, sum) => { const L = P.filter(p => p.d === d); return `<div><h3><span>${name}</span><span class="n">${usd(sum)}</span></h3>${L.map(p => `<div class="row"><b>${esc(p.s)}</b><span class="track"><span class="bar" style="display:block;width:${Math.max(2, 100 * p.usd / max).toFixed(0)}%;--c:var(--${d > 0 ? 'up' : 'down'})"></span></span><span class="n">${usd(p.usd)}</span><span class="n ${cls(p.pnl)}" title="Wynik po kosztach">${plus(p.pnl)}</span></div>`).join('') || '<p class="lead">Teraz żadnej.</p>'}</div>`; };
  $('#pos').innerHTML = side(1, 'Na wzrost', o.long) + side(-1, 'Na spadek', o.short);
  $('#trades').innerHTML = o.trades.length ? `<ul class="list">${o.trades.slice(0, 8).map(t => `<li><span><b>${esc(t.s)}</b> ${t.d > 0 ? 'na wzrost' : 'na spadek'}<small>${when(t.t)}</small></span><span class="n ${cls(t.net)}">${plus(t.net)}</span></li>`).join('')}</ul>` : '<p class="lead">Jeszcze nic.</p>';
  $('#books').innerHTML = `<ul class="list">${o.books.map(b => `<li><span>${esc(b.name)}<small>${esc(b.label)}</small></span><span>${b.ok ? '<b class="pos">gra</b>' : 'ćwiczy na sucho'}${!b.ok && b.need ? `<small>${Math.min(b.n, b.need)} z ${days(b.need)}</small>` : ''}</span></li>`).join('')}</ul>`;
  const t = o.test; $('#test').textContent = t ? `W teście na ${num(t.days / 365, 0)} latach historii główna strategia dawała średnio ${num(t.ret * 100)}% rocznie, z największym spadkiem po drodze o ${num(t.dd * 100)}%. Na plusie kończyło się ${num(t.good * 100)}% miesięcy. Na żywo może być gorzej.` : '';
}

function fresh() {
  if (!last) return; const age = Date.now() - last.t, on = age < 4 * 60_000; $('#live').className = on ? 'on' : ''; $('#live').textContent = on ? `Na żywo, ${hour(last.t)}` : `Stan z ${when(last.t)}`;
  $('#note').hidden = on && !last.stop; $('#note').textContent = !on ? 'Komputer z botem jest teraz wyłączony albo nie ma internetu. Widzisz ostatni zapisany stan.' : 'Handel jest teraz wstrzymany.';
}
async function load() {
  try { const r = await fetch('/api/stan', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); const o = await r.json(); last = o; if (sig !== String(o.t)) { sig = String(o.t); draw(o); } fresh(); }
  catch { if (last) fresh(); else { $('#live').textContent = 'Brak danych'; $('#sub').textContent = 'Bot nie przysłał jeszcze stanu konta. Zajrzyj za chwilę.'; } }
}
addEventListener('resize', () => { clearTimeout(draw.t); draw.t = setTimeout(() => { if (last?.curve.length > 1) chart(last.curve, last.start); }, 150); });
load(); setInterval(() => { if (!document.hidden) load(); }, 30_000); document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
