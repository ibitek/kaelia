import { theme, setTheme, THEMES } from './motyw.js';
import { createChart, LineSeries, AreaSeries, CandlestickSeries, HistogramSeries, createSeriesMarkers } from './vendor/lightweight-charts.js';
import { Swarm } from './swarm.js';
import { mount } from './ai.js';
import { face } from './robots.js';
import { mount as mountScalp } from './scalp.js';
import { mount as mountKompas } from './kompas.js';
import { mount as mountKonkurs } from './konkurs.js';
import { mount as mountHexa } from './hexa.js';
import { mount as mountPilot } from './pilot.js';
import { mount as mountCentrala } from './centrala.js';
import { mount as mountPro } from './pro.js';
import { mount as mountGuide } from './przewodnik.js';
import { LOC, DAY, tr, trDom, setWords, start as startLang } from './i18n.js';

const $ = s => document.querySelector(s), S = { log: [], trades: [], view: 'roj' };
startLang();
const nf = d => new Intl.NumberFormat(LOC, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }), N = [0, 1, 2, 3, 4, 5, 6].map(nf);
const num = (x, d = 2) => (x < 0 ? '−' : '') + N[d].format(Math.abs(x)), sgn = (x, d = 2) => (x > 0 ? '+' : '') + num(x, d);
const usd = (x, d = 2) => num(x, d) + ' $', susd = (x, d = 2) => sgn(x, d) + ' $', pct = (x, d = 1) => sgn(x * 100, d) + '%';
const px = x => num(x, x >= 10000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : x >= 0.1 ? 5 : 6), big = v => v >= 1e9 ? num(v / 1e9, 1) + ' mld' : v >= 1e6 ? num(v / 1e6, 0) + ' mln' : v >= 1e4 ? num(v / 1e3, 0) + ' tys.' : num(v, 0);
const cls = x => x > 0 ? 'pos' : x < 0 ? 'neg' : '', esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hhmm = t => new Date(t).toLocaleTimeString(DAY, { hour: '2-digit', minute: '2-digit', second: '2-digit' }), dt = t => new Date(t).toLocaleString(DAY, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), dd = t => new Date(t).toLocaleDateString(DAY, { month: 'short', year: 'numeric' });
const coin = s => /USDC$/.test(s) ? coin(s.replace(/USDC$/, 'USDT')) : S.meta.markets.find(m => m.sym === s)?.name || S.meta.names?.[s] || s.replace(/^10+(?=[A-Z])/, '').replace(/USDT$/, ''), fam = k => S.meta.fams.find(f => f.k === k)?.label || k, side = d => d > 0 ? '▲ Long' : '▼ Short';
const age = ms => ms < 36e5 ? Math.max(1, Math.round(ms / 6e4)) + ' min' : ms < 864e5 ? num(ms / 36e5, 1) + ' godz.' : num(ms / 864e5, 1) + ' dni';
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// Podmienia tylko to, co się zmieniło, więc fokus i zaznaczenie przeżywają odświeżanie co sekundę
function morph(a, b) {
  for (let i = 0; i < b.childNodes.length; i++) {
    const x = a.childNodes[i], y = b.childNodes[i];
    if (!x) { a.append(y.cloneNode(true)); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { x.replaceWith(y.cloneNode(true)); continue; }
    if (x.nodeType === 3) { if (x.data !== y.data) x.data = y.data; continue; }
    for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of y.attributes) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    morph(x, y);
  }
  while (a.childNodes.length > b.childNodes.length) a.lastChild.remove();
}
const last = new WeakMap();
function put(el, html) { if (typeof el === 'string') el = $(el); if (last.get(el) === html) return; last.set(el, html); const t = document.createElement(el.nodeName === 'TABLE' ? 'table' : 'div'); if (el instanceof SVGElement) { el.innerHTML = html; return; } t.innerHTML = html; trDom(t); morph(el, t); }

let toastT; function toast(m) { if (/failed to fetch|networkerror|load failed/i.test(m)) m = 'Brak połączenia z botem. Sprawdź, czy program działa.'; const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
async function cmd(o, ok) { try { const r = await fetch('/api/cmd', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }), j = await r.json(); if (!r.ok) throw new Error(j.error); if (ok) toast(ok); return true; } catch (e) { toast('Nie udało się: ' + e.message); return false; } }

// ---------- wykresy ----------
const base = () => ({ autoSize: true, layout: { background: { color: 'transparent' }, textColor: css('--dim'), fontFamily: css('--mono'), fontSize: 11 }, grid: { vertLines: { visible: false }, horzLines: { color: css('--grid') } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, timeVisible: true }, crosshair: { mode: 0 }, localization: { locale: LOC } });
const area = () => ({ lineColor: css('--honey2'), topColor: `rgba(${css('--area')},.2)`, bottomColor: `rgba(${css('--area')},0)` });
// Zmiana motywu na żywo: wykresy dostają nowe kolory, a reszta rysuje się od nowa
function dress() {
  const o = base(), u = css('--up'), d = css('--down'); if (eqC) { eqC.applyOptions(o); eqL.applyOptions(area()); eqB.applyOptions({ color: css('--dim') }); }
  if (cC) { cC.applyOptions(o); cS.applyOptions({ upColor: u, downColor: d, wickUpColor: u, wickDownColor: d }); lines.k = null; marks(); lines(); }
  if (S.st?.ready) route();
}
const local = t => t - new Date(t * 1000).getTimezoneOffset() * 60;
let eqC, eqL, eqB, cC, cS, cV, cM, cLines = [], cSel = { sym: 'BTCUSDT', tf: '1m' }, cBar;
async function equity() {
  if (!eqC) { eqC = createChart($('#eqchart'), { ...base(), handleScroll: false, handleScale: false }); eqB = eqC.addSeries(LineSeries, { color: css('--dim'), lineWidth: 1, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'price', precision: 0, minMove: 1 } }); eqL = eqC.addSeries(AreaSeries, { ...area(), lineWidth: 2, priceLineVisible: false, priceFormat: { type: 'price', precision: 0, minMove: 1 } }); }
  const e = S.eqh = await fetch('/api/equity').then(r => r.json()), m = new Map(e.map(x => [local(Math.floor(x[0] / 1000)), x])), a = [...m].sort((x, y) => x[0] - y[0]);
  eqL.setData(a.map(([t, x]) => ({ time: t, value: x[1] }))); eqB.setData(a.map(([t, x]) => ({ time: t, value: x[2] }))); eqC.timeScale().fitContent();
}
async function candles() {
  if (!cC) {
    cC = createChart($('#candles'), base()); const u = css('--up'), d = css('--down');
    cS = cC.addSeries(CandlestickSeries, { upColor: u, downColor: d, wickUpColor: u, wickDownColor: d, borderVisible: false }); cV = cC.addSeries(HistogramSeries, { priceScaleId: 'v', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false }); cC.priceScale('v').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } }); cM = createSeriesMarkers(cS, []);
  }
  const { sym, tf } = cSel, r = await fetch(`/api/${known(sym) ? 'candles' : 'hot'}?sym=${sym}&tf=${tf}&n=800`).then(r => r.json()); if (sym !== cSel.sym || tf !== cSel.tf || !r.length) return;
  const p = r.at(-1)[4], prec = p >= 10000 ? 1 : p >= 100 ? 2 : p >= 1 ? 4 : p >= 0.1 ? 5 : 6; cS.applyOptions({ priceFormat: { type: 'price', precision: prec, minMove: 10 ** -prec } });
  cS.setData(r.map(x => ({ time: local(x[0]), open: x[1], high: x[2], low: x[3], close: x[4] }))); cV.setData(r.map(x => ({ time: local(x[0]), value: x[5], color: x[4] >= x[1] ? 'rgba(47,168,147,.32)' : 'rgba(228,97,75,.32)' })));
  const st = tfSec(tf), l = r.at(-1); cBar = { t: l[0] + st, o: l[4], h: l[4], l: l[4], c: l[4] }; cSel.loaded = sym + tf; marks(); lines();
}
const known = s => S.meta.markets.some(m => m.sym === s);
const tfSec = tf => ({ '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 })[tf];
function marks() {
  if (!cM) return; const st = tfSec(cSel.tf), snap = t => local(Math.floor(t / 1000 / st) * st), m = [], u = css('--up'), d = css('--down');
  for (const t of S.trades) if (t.sym === cSel.sym && t.net != null) { m.push({ time: snap(t.t0), position: t.dir > 0 ? 'belowBar' : 'aboveBar', shape: t.dir > 0 ? 'arrowUp' : 'arrowDown', color: t.dir > 0 ? u : d, text: t.name }); m.push({ time: snap(t.t1), position: t.dir > 0 ? 'aboveBar' : 'belowBar', shape: 'circle', color: css('--honey'), text: susd(t.net) }); }
  for (const p of S.st?.pos || []) if (p.sym === cSel.sym && p.fund) m.push({ time: snap(p.t0), position: p.dir > 0 ? 'belowBar' : 'aboveBar', shape: p.dir > 0 ? 'arrowUp' : 'arrowDown', color: p.dir > 0 ? u : d, text: kto(p) });
  cM.setMarkers(m.sort((a, b) => a.time - b.time).slice(-80));
}
function lines() {
  if (!cS) return; const ps = (S.st?.pos || []).filter(p => p.sym === cSel.sym && p.fund && !p.para), k = JSON.stringify(ps.map(p => [p.key, p.stop])); if (lines.k === k + cSel.loaded) return; lines.k = k + cSel.loaded;
  cLines.forEach(l => cS.removePriceLine(l)); cLines = [];
  for (const p of ps) { cLines.push(cS.createPriceLine({ price: p.px, color: css('--honey'), lineWidth: 1, lineStyle: 0, title: kto(p) })); cLines.push(cS.createPriceLine({ price: p.stop, color: css('--dim'), lineWidth: 1, lineStyle: 2, title: 'stop' })); }
}
function liveBar(p) {
  if (!cBar || cSel.loaded !== cSel.sym + cSel.tf) return; const st = tfSec(cSel.tf), t = Math.floor(Date.now() / 1000 / st) * st;
  if (t > cBar.t) { cBar = { t, o: p, h: p, l: p, c: p }; clearTimeout(liveBar.t); liveBar.t = setTimeout(async () => { const r = await fetch(`/api/${known(cSel.sym) ? 'candles' : 'hot'}?sym=${cSel.sym}&tf=${cSel.tf}&n=2`).then(r => r.json()); for (const x of r.slice(-3)) if (local(x[0]) < local(cBar.t)) try { cS.update({ time: local(x[0]), open: x[1], high: x[2], low: x[3], close: x[4] }, true); } catch {} }, 3000); }
  cBar.h = Math.max(cBar.h, p); cBar.l = Math.min(cBar.l, p); cBar.c = p; if (t === cBar.t) cS.update({ time: local(t), open: cBar.o, high: cBar.h, low: cBar.l, close: p });
}

// ---------- dźwięk ----------
let ac; const sound = () => localStorage.getItem('roj-sound') === '1';
function beep(f, len = 0.12, v = 0.05) { if (!sound()) return; ac ||= new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); }

// ---------- rysowanie ----------
const row = (k, v, c = '') => `<div><dt>${k}</dt><dd class="${c}">${v}</dd></div>`;
const posRow = (p, act = true) => `<div class="p"><button class="lnk t" ${p.desk ? `data-pos="${p.key}"` : `data-agent="${p.id}"`} style="justify-self:start">${strona(p)} ${coin(p.sym)}</button><span class="num ${cls(p.fund ? p.pnl : p.sPnl)}">${p.fund ? susd(p.pnl) : pct(p.sPnl, 2)}</span><span class="s">${esc(p.name)}, ${p.fund ? `<span>${usd(p.fund, 0)}</span> (${num(100 * p.fund / S.st.fund.eq, 0)}% kapitału)` : p.want ? `czeka z ${usd(p.want.n, 0)} na cenę ${px(p.want.px)}` : 'na sucho'}, ${age(S.st.t - p.t0)}${p.fund && p.para ? '<br>moneta kupiona, tyle samo na spadek' : p.fund ? `<br>${p.allIn ? '<span class="allin">ALL-IN</span>, ' : ''}stop ${pct(p.dir * (p.stop / p.now - 1), 1)}${p.safe && p.risk < 1 ? ', już bez ryzyka' : `, <span>w razie stopu ${usd(-p.risk, 0)}</span>`}` : ''}</span>${act && p.fund ? `<button data-close="${p.key}">Zamknij</button>` : '<span></span>'}</div>`;
const DESK = { AI: 1, LOWCA: 1, SZEF: 1, ROZNICA: 1, SKALP: 1, KOMPAS: 1, GIELDA: 1, DOPLATY: 1, ZMIANA: 1, POPYT: 1, RATY: 1, WIATR: 1, SKOK: 1, STRAZ: 1, POLOWA: 1, ROWNY: 1, PANIKA: 1, RAZEM: 1, RAZEM4: 1, RAZEM5: 1, RAZEM6: 1, RAZEM7: 1, SWIEZY: 1, LAB: 1, SNAJPER: 1, ARBITRAZ: 1 };
// Para arbitrażu nie gra w żadną stronę, więc nie ma strzałki ani stopu
const strona = p => p.para ? '⇄ Para' : side(p.dir);
const jcls = e => e.kind + (e.kind === 'wyjscie' ? e.net > 0 ? ' good' : ' bad' : ''), li = e => `<li class="${jcls(e)}"><time>${hhmm(e.t)}</time>${e.id && !DESK[e.id] ? `<button class="lnk" style="text-align:left" data-agent="${e.id}">${esc(e.text)}</button>` : esc(e.text)}</li>`;

function drawState() {
  const s = S.st, F = s.fund; if (!s.ready) return boot(s.boot); $('#boot').classList.add('off');
  $('#net').textContent = S.down ? 'Silnik nie odpowiada' : s.net.up ? `Binance na żywo, ${Math.max(0, s.net.lag)} ms` : s.net.spare?.fresh ? 'Ceny zapasowe z OKX' : 'Brak połączenia z giełdą'; $('#net').classList.toggle('up', (s.net.up || !!s.net.spare?.fresh) && !S.down);
  const off = s.settings.paused || s.halt; $('#pause').textContent = off ? 'Wznów' : 'Pauza'; $('#pause').classList.toggle('on', !!off); $('#halt').hidden = !s.halt; if (s.halt) $('#halt').textContent = s.halt.text; news();
  document.title = tr(usd(F.eq, 0)) + ' · Kaelia';
  const day = F.eq / F.dayEq - 1, tot = F.eq / F.start - 1, btc = s.bench ? s.bench / F.start - 1 : 0;
  $('#inplay').textContent = `W grze ${usd(F.gross, 0)}`;
  if (S.view === 'roj') {
    const use = F.gross / F.eq, m = s.mode, note = s.halt || s.settings.paused ? '' : s.hold ? (s.pos.some(p => p.port && p.fund) && !(m.k === 'czekamy' && m.by === 'szef') ? 'Portfele grają normalnie. Tylko strategie i pomysły AI stoją: ' : 'Bez nowych wejść, ') + s.hold.replace(/[.]+$/, '') + '.' : m.k === 'atak' ? 'Tryb atak: strategie grają większymi stawkami.' : s.tide.dir ? `Prawie wszystko ${s.tide.dir < 0 ? 'spada' : 'rośnie'}, więc strategie nie otwierają ${s.tide.dir < 0 ? 'longów' : 'shortów'}.` : '';
    put('#play', `<div class="top2"><span>W grze teraz</span><b>${usd(F.gross, 0)}</b></div><div class="bar2" title="Pełny pasek to limit dźwigni ${F.maxLev}×"><i style="width:${Math.min(100, 100 * use / F.maxLev).toFixed(1)}%"></i></div><p class="note">${use > 1 ? `Dźwignia ${num(use, 2)}×: to suma wszystkich pozycji, więc jest większa niż kapitał.` : `To ${num(100 * use, 0)}% kapitału.`} Limit ${num(F.maxLev, 0)}×.</p><dl class="rows">${row('Na wzrosty', usd(F.long, 0)) + row('Na spadki', usd(F.short, 0)) + row('Gdyby padły wszystkie stopy', usd(-F.risk, 0), F.risk > 1 ? 'neg' : '') + row('Obrót od startu', usd(F.vol, 0))}</dl>${note ? `<p class="why">${esc(note)}</p>` : ''}`);
    $('#eq').textContent = usd(F.eq); put('#eqsub', row('Dziś', pct(day, 2), cls(day)) + row('Od startu', pct(tot, 2), cls(tot)) + row('BTC', pct(btc, 2), cls(btc)));
    const team = s.agents.filter(a => a.status === 'fundusz').length;
    const moved = F.eq - F.start + F.fees - F.funding, skf = F.by.SKALP?.fees || 0;
    put('#costs', row('Ruch cen, przed prowizją', susd(moved), cls(moved)) + row('Prowizje', susd(-F.fees), 'neg') + (skf ? row('w tym scalping', susd(-skf), 'dim') : '') + row('Poślizg na księdze', usd(F.slip)) + row('Funding', susd(F.funding)) + (F.mk.n || F.mk.miss ? row('Wejścia po własnej cenie', `${F.mk.hit} z ${F.mk.n}`) + row('Oszczędzone prowizje', usd(F.saved)) : '') + row('Dźwignia teraz', num(F.gross / F.eq, 2) + '×') + row('Pozycje', `${F.n} z ${s.settings.maxPos}`) + (() => { const k = F.by.SKALP || { n: 0, wins: 0 }, n = F.trades - k.n; return row('Transakcje', n + (n ? `, trafionych ${Math.round(100 * (F.wins - k.wins) / n)}%` : '')) + (k.n ? row('Scalping', `${k.n}, trafionych ${Math.round(100 * k.wins / k.n)}%`) : ''); })() + row('Agenci w funduszu', team) + row('Ćwiczą na sucho', s.agents.filter(a => a.status === 'inkubator').length));
    const sk = s.pos.filter(p => p.id === 'SKALP' && p.fund), pf = s.pos.filter(p => p.port && p.fund), ps = s.pos.filter(p => p.id !== 'SKALP' && !p.port && (p.fund || p.want)).sort((a, b) => b.fund - a.fund); $('#poscnt').textContent = ps.filter(p => p.fund).length || '';
    put('#poslist', (pf.length ? `<p class="why"><a href="#${pf.every(p => kto(p) !== p.name) ? 'hexa' : 'kompas'}">${pf.every(p => kto(p) !== p.name) ? 'Hexa' : new Set(pf.map(p => p.id)).size > 1 ? 'Portfele' : pf[0].name}</a>: ${pf.length} pozycji za ${usd(pf.reduce((a, p) => a + p.fund, 0), 0)}, teraz <span class="${cls(pf.reduce((a, p) => a + p.pnl, 0))}">${susd(pf.reduce((a, p) => a + p.pnl, 0))}</span></p>` : '') + (sk.length ? `<p class="why"><a href="#scalping">Scalping</a>: otwarte ${sk.length}, teraz <span class="${cls(sk.reduce((a, p) => a + p.pnl, 0))}">${susd(sk.reduce((a, p) => a + p.pnl, 0))}</span></p>` : '') + ps.map(p => posRow(p)).join('') || `<p class="empty">${off ? 'Handel wstrzymany.' : team ? 'Teraz bez pozycji. Agenci czekają na swoje sygnały.' : 'Fundusz jest w gotówce, dopóki któraś strategia nie zda egzaminu.'}</p>`);
  }
  swarm.state(s); centrala.draw(); pro.draw(); ai.drawCosts();
  if (S.view === 'rynek') { const ps = s.pos.filter(p => p.sym === cSel.sym).sort((a, b) => b.fund - a.fund); put('#mpos', ps.map(p => posRow(p)).join('') || '<p class="empty">Nikt nie ma tu teraz pozycji.</p>'); lines(); }
  if (S.view === 'agenci') drawAgents();
  if (S.view === 'ewolucja') { const x = s.spread; put('#spread', x ? `<p class="note">Kupuje najsilniejsze monety i gra na spadek najsłabszych, więc nie musi zgadywać kierunku całego rynku.</p><p class="why ${x.ok ? 'pos' : 'neg'}">${x.ok ? 'Zdała egzamin, dostaje pieniądze.' : x.past ? `Historia zdana. Na sucho musi jeszcze zarobić w ${x.trades} pozycjach.` : 'Nie zdała egzaminu, ćwiczy na sucho.'}</p><dl class="rows">${row('Pewność, że to nie fart', `${Math.round((x.full || 0) * 100)}%`) + row(x.crutch ? `Pewność bez ${coin(x.crutch)}` : 'Pewność bez jednej monety', `${Math.min(99, Math.round(x.conf * 100))}%, próg ${Math.round(x.need * 100)}%`) + row('Sharpe: nauka', num(x.train, 2), cls(x.train)) + row('Sharpe: sprawdzian', num(x.val, 2), cls(x.val)) + row('Sharpe: egzamin', num(x.hold, 2), cls(x.hold)) + row('Na żywo, otwarty układ', pct(x.now, 2), cls(x.now)) + row('Na żywo, zamknięte', x.live.n ? `${pct(x.live.sum, 2)} z ${x.live.n}` : 'jeszcze nic')}</dl><p class="note">Kupno: ${x.long.map(coin).join(', ') || 'brak'}. Na spadek: ${x.short.map(coin).join(', ') || 'brak'}. Zmiana układu co ${x.g.hold} dni.</p>` : '<p class="note">Egzamin właśnie trwa.</p>'); }
  if (S.drawer === 'ctl') drawCtl();
}
function boot(b) { $('#boottext').textContent = b.phase === 'dane' ? `Prawdziwa historia rynków: ${b.done} z ${b.total}` : b.text; $('#bootbar').style.width = 100 * b.done / b.total + '%'; const l = b.phase === 'dane' && b.bars ? `${b.text}: ${num(b.bars, 0)}` : ''; if (l && boot.l !== l) { boot.l = l; const e = document.createElement('li'); e.textContent = l; $('#bootlog').prepend(e); } }

let aF = 'praca';
function drawAgents() {
  const f = { praca: a => a.status !== 'emeryt', fundusz: a => a.status === 'fundusz', inkubator: a => a.status === 'inkubator', emeryt: a => a.status === 'emeryt' }, L = { praca: 'Pracujący', fundusz: 'Fundusz', inkubator: 'Inkubator', emeryt: 'Odwołani' };
  put('#afilter', Object.keys(L).map(k => `<button data-af="${k}" class="${aF === k ? 'on' : ''}">${L[k]} ${S.st.agents.filter(f[k]).length}</button>`).join(''));
  const r = S.st.agents.filter(f[aF]).sort((a, b) => b.w - a.w || b.live.pnl - a.live.pnl);
  const kg = r.some(a => a.w); put('#atable', `<thead><tr><th>Agent</th><th>Metoda</th><th>Interwał</th><th>Rola</th>${kg ? '<th class="n">Waga</th>' : ''}<th class="n">Zamknięte na żywo</th><th class="n">Transakcje</th><th class="n">Otwarte teraz</th><th class="n">Pewność</th><th class="n">Sharpe w teście</th><th class="n">Na obcych monetach</th><th>${aF === 'emeryt' ? 'Powód' : 'Czego brakuje do pieniędzy'}</th></tr></thead><tbody>${r.map(a => `<tr data-id="${a.id}"><td><button class="lnk" data-agent="${a.id}">${a.name}</button></td><td>${fam(a.fam)}</td><td>${a.tf}</td><td><span class="tag ${a.status}">${a.status}${a.pinned ? ' (Twój wybór)' : ''}</span></td>${kg ? `<td class="n">${a.w ? num(a.w, 2) + '×' : ''}</td>` : ''}<td class="n ${cls(a.live.pnl)}">${pct(a.live.pnl, 2)}</td><td class="n">${a.live.trades}</td><td class="n">${a.open ? `${a.open} za <span class="${cls(a.now)}">${pct(a.now, 2)}</span>` : ''}</td><td class="n">${a.conf == null ? '' : Math.min(99, Math.round(a.conf * 100)) + '%'}</td><td class="n ${a.oos < 0 ? 'neg' : ''}">${a.oos == null ? '' : num(a.oos, 2)}</td><td class="n ${a.far < 0 ? 'neg' : ''}">${a.far == null ? '' : num(a.far, 2)}</td><td class="lack">${aF === 'emeryt' ? esc(a.endWhy || '') : a.ok ? '<span class="pos">zdany egzamin</span>' : esc(a.miss || 'czeka na egzamin') + (a.more ? ` <span class="dim">i jeszcze ${a.more}</span>` : '')}</td></tr>`).join('') || '<tr><td colspan="11" class="w">Nikogo tu nie ma.</td></tr>'}</tbody>`);
}
let jF = 'wszystko';
function drawLog() {
  put('#feed', S.log.slice(-40).reverse().map(li).join(''));
  if (S.view !== 'dziennik') return;
  const K = { wszystko: 'Wszystko', wejscie: 'Wejścia', wyjscie: 'Wyjścia', rada: 'Rada', ryzyko: 'Ryzyko', ai: 'AI', zwiad: 'Zwiad', system: 'System' };
  put('#jfilter', Object.keys(K).map(k => `<button data-jf="${k}" class="${jF === k ? 'on' : ''}">${K[k]}</button>`).join('')); put('#journal', S.log.filter(e => jF === 'wszystko' || e.kind === jF).slice(-200).reverse().map(li).join('') || '<li>Brak wpisów.</li>');
  const T = S.trades.filter(t => t.net != null).slice(-150).reverse();
  put('#ttable', `<thead><tr><th>Koniec</th><th>Agent</th><th>Pozycja</th><th class="n">Kwota</th><th class="n">Wejście</th><th class="n">Wyjście</th><th class="n">Prowizje</th><th class="n">Wynik</th><th>Dlaczego</th></tr></thead><tbody>${T.map(t => `<tr ${DESK[t.id] ? '' : `data-id="${t.id}"`}><td>${dt(t.t1)}</td><td>${t.name}</td><td>${side(t.dir)} ${coin(t.sym)}</td><td class="n">${usd(t.notional, 0)}</td><td class="n">${px(t.p0)}</td><td class="n">${px(t.p1)}</td><td class="n">${usd(t.fees)}</td><td class="n ${cls(t.net)}">${susd(t.net)}</td><td class="w">${esc(t.whyIn)}. Koniec: ${esc(t.why)}.</td></tr>`).join('') || '<tr><td colspan="9" class="w">Fundusz nie zamknął jeszcze żadnej transakcji.</td></tr>'}</tbody>`);
}
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
function drawEvo() {
  const e = S.evo; if (!e || S.view !== 'ewolucja') return; const now = Date.now(), T = S.meta.tfs, FA = S.meta.fams, r = 51, dx = r * 1.8, dy = r * 1.62, x0 = 118, y0 = 86;
  put('#evostats', row('Przetestowane strategie', num(e.trials, 0)) + row('Tempo', e.resting ? 'odpoczywa' : num(e.rate, 1) + ' / s') + row('Nowe rekordy', num(e.improved, 0))); $('#evolearn').hidden = !e.learn; if (e.learn) put('#evolearn', `Strategie na 4 h i 1 dzień uczą się też na ${e.learn} monetach spoza swoich rynków. Drugie tyle jest odłożone tylko na egzamin.`);
  let h = FA.map((f, i) => `<text class="ax" x="${x0 + dx * i}" y="22" text-anchor="middle">${f.label}</text>`).join('') + T.map((t, j) => `<text class="ax" x="6" y="${y0 + dy * j + 5}">${t.k}</text>`).join('');
  for (const c of e.cells) {
    const i = FA.findIndex(f => f.k === c.fam), j = T.findIndex(t => t.k === c.tf), x = x0 + dx * i, y = y0 + dy * j, p = c.top, v = p?.val, box = (q, more) => `<rect class="cell" x="${(x - q).toFixed(1)}" y="${(y - q * 0.76).toFixed(1)}" width="${2 * q}" height="${(q * 1.52).toFixed(1)}" rx="12" ${more}/>`;
    const col = v == null ? css('--raise') : mix(css('--mid'), css(v > 0 ? '--cellup' : '--celldn'), Math.min(1, Math.abs(v) / 2)), hot = now - c.hitAt < 6000;
    h += `<g class="hx" ${p ? `data-agent="${p.id}" tabindex="0" role="button"` : ''} aria-label="${fam(c.fam)} ${c.tf}: ${v == null ? 'brak wyniku' : 'sprawdzian ' + num(v, 1)}"><title>${fam(c.fam)}, ${c.tf}. Prób: ${c.tried}. ${p ? `Najlepszy: ${p.name}, nauka ${num(p.train, 2)}, sprawdzian ${v == null ? 'brak' : num(v, 2)}${p.hold == null ? '' : `, egzamin ${num(p.hold, 2)}, pewność ${Math.min(99, Math.round(p.conf * 100))}%`}` : 'Jeszcze pusto'}</title>${box(r - 7, `fill="${col}" ${hot ? `stroke="${css('--ink')}" stroke-width="2"` : ''}`)}${p?.ok ? box(r - 11, `fill="none" stroke="${css('--honey')}" stroke-width="3"`) : ''}<text class="v" x="${x}" y="${y + 3}">${v == null ? '·' : sgn(v, 1)}</text><text class="m" x="${x}" y="${y + 21}">${p?.conf == null ? '' : Math.min(99, Math.round(p.conf * 100)) + '%'}</text></g>`;
  }
  put('#comb', h);
  plot('#evochart', e.history.map(p => [p.n, p.fit, p.val]), [css('--honey2'), css('--up')], ['Nauka', 'Sprawdzian']); scatter(e.recent.filter(p => p[1] != null));
}
const W = 420, H = 190, L = 34, B = 24; const ticks = (a, b, n = 4) => { const s = (b - a) / n, m = 10 ** Math.floor(Math.log10(s)), q = [1, 2, 5, 10].find(k => k * m >= s) * m, o = []; for (let v = Math.ceil(a / q) * q; v <= b + 1e-9; v += q) o.push(+v.toFixed(6)); return o; };
function plot(sel, d, cols, names) {
  if (d.length < 2) return put(sel, '<p class="empty">Wykres pojawi się po pierwszych 500 próbach.</p>'); const xs = d.map(p => p[0]), ys = d.flatMap(p => p.slice(1)), x0 = xs[0], x1 = xs.at(-1), a = Math.min(0, ...ys), b = Math.max(...ys) * 1.08 || 1, X = v => L + (v - x0) / (x1 - x0 || 1) * (W - L - 34), Y = v => H - B - (v - a) / (b - a) * (H - B - 8);
  put(sel, `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${names.join(' i ')}"><title>${names.map((n, i) => `${n}: ${num(d.at(-1)[i + 1], 2)}`).join(', ')}</title>${ticks(a, b).map(v => `<line x1="${L}" x2="${W - 34}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${num(v, v % 1 ? 1 : 0)}</text>`).join('')}<text x="${L}" y="${H - 5}">${num(x0, 0)} prób</text><text x="${W - 34}" y="${H - 5}" text-anchor="end">${num(x1, 0)}</text>${cols.map((c, i) => `<polyline points="${d.map(p => X(p[0]).toFixed(1) + ',' + Y(p[i + 1]).toFixed(1)).join(' ')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(x1)}" cy="${Y(d.at(-1)[i + 1])}" r="4" fill="${c}" stroke="${css('--panel')}" stroke-width="2"/><text x="${W - 27}" y="${Y(d.at(-1)[i + 1]) + 4}">${num(d.at(-1)[i + 1], 1)}</text>`).join('')}</svg>`);
}
function scatter(d) {
  if (d.length < 3) return put('#evoscatter', '<p class="empty">Czekam na pierwsze udane próby.</p>'); const c = v => Math.max(-3, Math.min(3.5, v)), X = v => L + (c(v) + 3) / 6.5 * (W - L - 12), Y = v => H - B - 8 - (c(v) + 3) / 6.5 * (H - B - 16);
  put('#evoscatter', `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Nauka kontra sprawdzian">${[-2, 0, 2].map(v => `<line x1="${L}" x2="${W - 12}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(${v ? '--rule' : '--zero'})"/><line y1="8" y2="${H - B - 8}" x1="${X(v)}" x2="${X(v)}" stroke="var(${v ? '--rule' : '--zero'})"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${num(v, 0)}</text><text x="${X(v)}" y="${H - 14}" text-anchor="middle">${num(v, 0)}</text>`).join('')}<text x="${W - 12}" y="${H - 1}" text-anchor="end">nauka →</text><text x="${L + 5}" y="17">↑ sprawdzian</text>${d.map((p, i) => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="${css('--honey2')}" fill-opacity="${(0.25 + 0.65 * i / d.length).toFixed(2)}" stroke="${css('--panel')}"><title>${p[2]}: nauka ${num(p[0], 2)}, sprawdzian ${num(p[1], 2)}</title></circle>`).join('')}</svg>`);
}

// ---------- panel boczny ----------
async function openAgent(id) {
  const r = await fetch('/api/agent?id=' + encodeURIComponent(id)); if (!r.ok) return toast('Ta strategia wypadła już z siatki.'); const a = await r.json(), x = a.exam, w = a.row; S.drawer = id; const D = $('#drawer'); D.hidden = false; $('#ctl').setAttribute('aria-expanded', 'false');
  let h = `<button class="x" data-x>Zamknij</button><h1>${a.name}</h1>${w?.idea ? `<p style="margin:6px 0">${esc(w.idea)}</p>` : ''}<p class="note">${fam(a.g.fam)}, świece ${a.g.tf}: ${esc(a.about)}.</p>`;
  if (w) h += `<dl class="trio">${row('Rola', w.status)}${row('Na żywo', pct(w.live.pnl, 2), cls(w.live.pnl))}${row('Transakcje', w.live.trades)}</dl>`;
  h += `<h2>Zasady</h2><ul>${a.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
  if (x) {
    const c = x.curve, a0 = Math.min(0, ...c), b = Math.max(0.001, ...c), X = i => i / (c.length - 1) * 400, Y = v => 128 - (v - a0) / (b - a0) * 106, [p, q] = x.cuts;
    h += `<h2>Test na historii, po kosztach</h2><div class="curve"><svg viewBox="0 0 400 150" role="img" aria-label="Krzywa zysku w teście"><rect x="${p * 400}" width="${(q - p) * 400}" y="16" height="114" fill="var(--raise)"/><rect x="${q * 400}" width="${(1 - q) * 400}" y="16" height="114" fill="var(--late)"/><line x2="400" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--zero)"/><polyline points="${c.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="${css('--honey2')}" stroke-width="2"/><text x="2" y="11">nauka</text><text x="${p * 400 + 3}" y="11">sprawdzian</text><text x="${q * 400 + 3}" y="11">egzamin</text><text x="0" y="146">${dd(x.from)}</text><text x="400" y="146" text-anchor="end">${dd(x.to)}</text></svg></div>
    <table class="table"><thead><tr><th></th><th class="n">Zwrot</th><th class="n">Sharpe</th><th class="n">Obsunięcie</th></tr></thead><tbody>${[['Nauka', x.train], ['Sprawdzian', x.val], ['Egzamin', x.hold]].map(([n, s]) => `<tr><td>${n}, ${num(s.days, 0)} dni</td><td class="n ${cls(s.net)}">${pct(s.net)}</td><td class="n">${num(s.sharpe, 2)}</td><td class="n">${num(s.dd * 100, 1)}%</td></tr>`).join('')}</tbody></table>
    <h2>Czy to nie fart?</h2><p>Pewność <b>${Math.min(99, Math.round(x.conf * 100))}%</b>, z poprawką na liczbę różnych strategii sprawdzonych na tym interwale (${x.looks}). Po drobnym poruszeniu liczb zarabia ${Math.round(x.sturdy * 100)}% kopii.</p><p class="note" style="margin-top:6px">${a.verdict.length ? 'Nie dostaje kapitału: ' + a.verdict.map(esc).join(', ') + '.' : 'Zdaje wszystkie progi obecnego profilu ryzyka.'}</p>
    ${a.abroad ? `<h2>Monety, których nie znał</h2><dl class="rows">${row('Sharpe na monetach odłożonych na egzamin', num(a.abroad.s, 2), cls(a.abroad.s))}${a.abroad.all ? row('Sharpe na wszystkich obcych monetach', num(a.abroad.all.s, 2), cls(a.abroad.all.s)) : ''}${row('Starsze lata i nowsze', num(a.abroad.a, 2) + ' i ' + num(a.abroad.b, 2))}${row('Monety na plusie', `${a.abroad.plus} z ${a.abroad.coins}`)}</dl>` : ''}
    <h2>Styl gry</h2><dl class="rows">${row('Transakcje w teście', num(x.trades, 0))}${row('Trafione', Math.round(x.win * 100) + '%')}${row('Zysk do straty', num(x.pf, 2))}${row('Średnio w pozycji', num(x.avgBars, 0) + ' świec')}${row('Zjadły koszty', num(x.cost * 100, 1) + '% kapitału')}</dl>`;
  }
  if (a.brain) h += brain(a.brain);
  if (a.trades.length) h += `<h2>Ostatnie transakcje</h2><dl class="rows">${a.trades.reverse().slice(0, 8).map(t => row(`${side(t.dir)} ${coin(t.sym)}, ${esc(t.why)}`, t.net != null ? susd(t.net) : pct(t.shadow / 1e4, 2) + ' na sucho', cls(t.net ?? t.shadow))).join('')}</dl>`;
  if (w && w.status !== 'emeryt') h += `<div class="brow">${w.pinned ? `<button data-pin="0" data-pid="${id}">Cofnij wymuszenie</button>` : w.status !== 'fundusz' ? `<button data-pin="1" data-pid="${id}">Wpuść do funduszu</button>` : ''}<button class="danger" data-retire="${id}">Odwołaj agenta</button></div>`;
  D.innerHTML = h; D.scrollTop = 0; D.querySelector('[data-x]').focus({ preventScroll: true });
}
// Powód pozycji głównej strategii pisze przewodnik, w obu językach naraz. Reszta ma krótki powód od programu.
const hexa = () => !!(S.kompas?.lead?.on && S.kompas.lead.hexa), HEXA = ['RAZEM7', 'SNAJPER', 'ARBITRAZ'], kto = p => p.fund && hexa() && HEXA.includes(p.id) ? p.id === 'RAZEM7' ? 'Hexa' : `Hexa, ${p.name}` : p.name;
const why = (p, tag = 'span', x = '') => { const g = p.id === 'RAZEM7' && S.powod?.(p); return g ? `<${tag} ${x} data-raw>${g.dots} ${esc(g.text)}</${tag}>` : `<${tag} ${x}>${esc(p.whyIn)}</${tag}>`; };
function openPos(key) {
  const p = S.st.pos.find(p => p.key === key); if (!p) return toast('Ta pozycja jest już zamknięta.'); S.drawer = 'pos'; last.delete($('#drawer')); const D = $('#drawer'); D.hidden = false; const m = p.dir * (p.now / p.px - 1);
  D.innerHTML = `<button class="x" data-x>Zamknij</button><h1>${strona(p)} ${coin(p.sym)}</h1><p class="note">${esc(kto(p))}, ${p.fund ? usd(p.fund, 0) : 'na sucho'}</p>${why(p, 'p', 'style="margin-top:12px"')}<dl class="rows" style="margin-top:14px">${row('Wynik po kosztach', p.fund ? susd(p.pnl) : pct(p.sPnl, 2), cls(p.fund ? p.pnl : p.sPnl))}${p.para ? '' : row('Ruch ceny', pct(m, 2), cls(m)) + row('Na zero wychodzi po', pct(p.cost, 3)) + row('Wejście', px(p.px)) + row('Teraz', px(p.now)) + row('Stop', px(p.stop))}${p.tp ? row('Cel', px(p.tp)) : ''}${p.until ? row('Zamknie się najpóźniej', dt(p.until)) : ''}</dl><div class="brow"><button data-open="${p.sym}">Pokaż wykres</button>${p.fund ? `<button class="danger" data-close="${p.key}">Zamknij pozycję</button>` : ''}</div>`; D.querySelector('[data-x]').focus({ preventScroll: true });
}
function brain(b) {
  const w = b.w, H1 = [], iy = i => 18 + i * 24, hy = i => 48 + i * 36; for (let q = 0; q < 4; q++) { let s = w[q * 9 + 8]; for (let j = 0; j < 8; j++) s += w[q * 9 + j] * b.x[j]; H1.push(Math.tanh(s)); } const co = v => v > 0 ? css('--up') : css('--down'); let g = '';
  for (let q = 0; q < 4; q++) { for (let j = 0; j < 8; j++) { const v = w[q * 9 + j]; g += `<line x1="112" y1="${iy(j)}" x2="230" y2="${hy(q)}" stroke="${co(v * b.x[j])}" stroke-width="${(Math.abs(v * b.x[j]) * 2 + 0.3).toFixed(1)}" stroke-opacity=".7"/>`; } const v = w[36 + q]; g += `<line x1="230" y1="${hy(q)}" x2="345" y2="102" stroke="${co(v * H1[q])}" stroke-width="${(Math.abs(v * H1[q]) * 3 + 0.3).toFixed(1)}" stroke-opacity=".8"/>`; }
  g += b.x.map((v, i) => `<text x="100" y="${iy(i) + 4}" text-anchor="end">${b.features[i]}</text><circle cx="112" cy="${iy(i)}" r="${4 + 4 * Math.min(1, Math.abs(v))}" fill="${co(v)}"/>`).join('') + H1.map((v, i) => `<circle cx="230" cy="${hy(i)}" r="${5 + 6 * Math.abs(v)}" fill="${co(v)}"/>`).join('') + `<circle cx="345" cy="102" r="${8 + 9 * Math.abs(b.out)}" fill="${co(b.out)}"/><text x="345" y="140" text-anchor="middle">${b.out > 0 ? 'wzrost' : 'spadek'} ${Math.round(Math.abs(b.out) * 100)}%</text>`;
  return `<h2>Co sieć myśli o ${coin(b.sym)}</h2><p class="note">Turkus ciągnie w górę, czerwień w dół. Grubość to siła. Do wejścia trzeba ${Math.round(b.thr * 100)}%.</p><div class="curve" style="height:215px"><svg viewBox="0 0 400 212" role="img" aria-label="Sieć neuronowa">${g}</svg></div>`;
}
function drawCtl() {
  const s = S.st.settings, P = S.meta.profiles;
  put('#drawer', `<button class="x" data-x>Zamknij</button><h1>Sterowanie</h1><h2>Ryzyko</h2>${Object.entries(P).map(([k, p]) => `<button class="opt ${s.profile === k ? 'on' : ''}" data-profile="${k}">${p.label}<small>Dzienne wahania ok. ${num(p.volTarget * 100, 1)}%, dźwignia do ${p.maxLev}×, pewność od ${Math.min(99, Math.round(p.conf * 100))}%. Stop po stracie ${Math.round(p.dayStop * 100)}% dziennie.</small></button>`).join('')}
  <h2>Stawki</h2>${Object.entries(S.meta.stakes).map(([k, x]) => `<button class="opt ${s.stake === k ? 'on' : ''}" data-stake="${k}">${x.label}<small>${{ male: 'Tak jak na początku, drobne kwoty.', duze: 'Do 3 razy większe pozycje strategii.', ogromne: 'Do 6 razy większe pozycje. Straty też.' }[k]}</small></button>`).join('')}<p class="note">Pełną stawkę dostaje dopiero strategia, która zarabia na żywo.</p><label class="sw"><span>Zespół AI może grać all-in</span><input type="checkbox" data-set="allin" ${s.allin ? 'checked' : ''}></label>
  <h2>Tryb gry</h2><div class="modes">${Object.entries(S.meta.modes).map(([k, x]) => `<button class="${S.st.mode.k === k ? 'on' : ''}" data-mode="${k}">${x.label}</button>`).join('')}</div><p class="note">${S.st.mode.until ? `Do ${hhmm(S.st.mode.until).slice(0, 5)}${S.st.mode.by === 'szef' ? ', Twoja decyzja' : ', decyzja Królowej'}.` : 'Czekamy: żadnych nowych wejść z pieniędzmi. Atak: większe stawki.'}</p>
  <h2>Kto dostaje pieniądze</h2><label class="sw"><span>Tylko mocne strategie</span><input type="checkbox" data-set="strict" ${s.strict ? 'checked' : ''}></label><p class="note">Strategie 4 h i dzienne z pewnością od 90%, a od 60% dopiero gdy zarobią na sucho w 10 transakcjach. Szybkie muszą zarobić w 30. Kto w teście miał obsunięcie ponad 30%, nie gra.</p>
  ${ai.controls(s)}
  <h2>Kto gra kontem</h2><label class="sw"><span>Hexa gra całym kontem</span><input type="checkbox" data-set="lead" ${s.lead?.on ? 'checked' : ''}></label><p class="note">Hexa dostała całe główne konto za wygraną w konkursie, a pozostałe portfele liczą się dalej na sucho. Gdy konto spadnie mocniej niż kiedykolwiek w teście, bezpiecznik sam wraca do poprzedniej gry. Po wyłączeniu działają ustawienia niżej.</p><h2>Kompas i Kuźnia</h2><label class="sw"><span>Kompas gra pieniędzmi, gdy ma prawo</span><input type="checkbox" data-set="compass" ${s.compass.on ? 'checked' : ''}></label><label class="sw"><span>Zespół gra w parze z Kompasem</span><input type="checkbox" data-set="pair" ${s.pair?.on ? 'checked' : ''}></label><p class="note">Konto dzieli się wtedy na dwie pule: jedną gra Kompas, drugą Zespół bez starych trendów, jeszcze przed końcem próby. Po zbyt dużym spadku bezpiecznik sam oddaje pieniądze Kompasowi.</p><label class="sw"><span>Laboratorium szuka portfeli</span><input type="checkbox" data-set="lab" ${s.lab.on ? 'checked' : ''}></label><label class="sw"><span>Tani model wymyśla strategie</span><input type="checkbox" data-set="forge" ${s.forge.on ? 'checked' : ''}></label>
  <h2>Moc hodowli</h2><p class="note" id="pw">${s.power ? `Wątki procesora: ${s.power} z ${S.meta.cores}` : 'Hodowla stoi, handel działa'}</p><input type="range" id="power" min="0" max="${S.meta.cores}" value="${s.power}" aria-label="Moc hodowli">
  <h2>Rynki</h2>${S.meta.markets.map(m => `<label class="sw"><span>${m.name}</span><input type="checkbox" data-mk="${m.sym}" ${s.markets[m.sym] ? 'checked' : ''}></label>`).join('')}
  <h2>Podgląd dla znajomych</h2><label class="sw"><span>Pokazuj ten ekran na usekaelia.xyz</span><input type="checkbox" data-set="share" ${s.share?.on ? 'checked' : ''}></label><p class="note">Każdy, kto zna adres, widzi to samo, co Ty: także narady i wydatki na AI. Twoich rozmów z Kaelią nie widać. Nikt nie może tam odzywać się na naradach ani zmieniać ustawień.</p><label class="sw"><span>Goście mogą pytać Kaelię</span><input type="checkbox" data-set="ask" ${s.share?.ask !== false ? 'checked' : ''}></label><p class="note">Pytania gości mieszczą się w dziennym limicie AI i biorą z niego najwyżej 0,05 $. Odpowiada nauczyciel, który niczego nie może zmienić.${S.guide?.view?.goscie ? ` Dzisiaj pytań: ${S.guide.view.goscie.n}, koszt ${S.guide.view.goscie.usd.toFixed(3).replace('.', ',')} $.` : ''}</p>
  <h2>Ekran</h2><div class="modes">${Object.entries(THEMES).map(([k, x]) => `<button class="${theme() === k ? 'on' : ''}" data-motyw="${k}">${x[0]}</button>`).join('')}</div><label class="sw"><span>Dźwięki wejść i wyjść</span><input type="checkbox" id="snd" ${sound() ? 'checked' : ''}></label>
  <h2>Konto demo</h2><p class="note">Zaczyna od 10 000 $ i czyści historię transakcji. Wyhodowane strategie zostają.</p><div class="brow" style="margin-top:8px"><button class="danger" id="reset">${S.sure ? 'Na pewno? Kliknij jeszcze raz' : 'Wyzeruj konto demo'}</button></div>`);
}
const shut = () => { $('#drawer').hidden = true; last.delete($('#drawer')); S.drawer = null; $('#ctl').setAttribute('aria-expanded', 'false'); };

// ---------- rynek ----------
function drawBook(b) {
  if (S.view !== 'rynek' || b?.s !== cSel.sym) return; const m = Math.max(...b.a.map(x => x[1]), ...b.b.map(x => x[1])), l = (x, c) => `<div class="${c}" style="--w:${(100 * x[1] / m).toFixed(0)}%"><span>${px(x[0])}</span><span>${big(x[0] * x[1])}</span></div>`;
  put('#book', [...b.a].reverse().map(x => l(x, 'a')).join('') + `<div class="mid"><span>${px((b.a[0][0] + b.b[0][0]) / 2)}</span><span class="dim">spread ${num((b.a[0][0] / b.b[0][0] - 1) * 1e4, 2)} bps</span></div>` + b.b.map(x => l(x, 'b')).join(''));
}
function drawSyms(p = {}) { const X = (S.meta.news || []).map(s => ({ sym: s, name: coin(s) })), L = [...S.meta.markets, ...X]; if (!L.some(m => m.sym === cSel.sym)) L.push({ sym: cSel.sym, name: coin(cSel.sym) }); put('#syms', L.map(m => `<button data-sym="${m.sym}" class="${m.sym === cSel.sym ? 'on' : ''}">${m.name} <span class="num">${p[m.sym] ? pct(p[m.sym][1]) : ''}</span></button>`).join('')); put('#tfs', S.meta.tfs.map(t => `<button data-tf="${t.k}" class="${t.k === cSel.tf ? 'on' : ''}">${t.k}</button>`).join('')); }
function pickSym(sym) { cSel.sym = sym; cmd({ cmd: 'focus', sym }); drawSyms(S.p); candles(); }

// Pięć działów zamiast jedenastu zakładek: pierwszy widok w dziale jest w głównym menu
const GROUPS = [[['kompas', 'Kompas'], ['scalping', 'Scalping']], [['rynek', 'Wykresy'], ['radar', 'Radar'], ['wiadomosci', 'Wiadomości']], [['narada', 'Narada'], ['agenci', 'Agenci'], ['laboratorium', 'Laboratorium'], ['ewolucja', 'Ewolucja']], [['koszty', 'Koszty'], ['dziennik', 'Dziennik']]];
function route() {
  const v = ['roj', 'hexa', 'autopilot', 'narada', 'kompas', 'konkurs', 'nowy', 'okx', 'scalping', 'radar', 'wiadomosci', 'ewolucja', 'rynek', 'agenci', 'laboratorium', 'koszty', 'dziennik'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'roj'; S.view = v;
  for (const e of document.querySelectorAll('.view')) e.hidden = e.id !== 'v-' + v; const G = GROUPS.find(g => g.some(x => x[0] === v)) || [[v]]; $('#sub').hidden = G.length < 2; put('#sub', G.length < 2 ? '' : G.map(([k, n]) => `<a href="#${k}">${n}</a>`).join(''));
  for (const a of document.querySelectorAll('nav a')) { const h = a.getAttribute('href').slice(1); h === v || a.parentElement.id === 'nav' && h === G[0][0] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  swarm.on = v === 'roj'; if (v !== 'roj') centrala.kino(false); if (!S.meta) return; if (S.st?.ready) { drawState(); if (v === 'roj') equity(); if (v === 'rynek') { drawSyms(S.p); pickSym(cSel.sym); } } drawEvo(); drawLog(); ai.draw(); scalp.draw(); komp.draw(); hex.draw(); pil.draw();
}
const openMarket = sym => { shut(); cSel.sym = sym; if (location.hash === '#rynek') pickSym(sym); else location.hash = 'rynek'; };
const ai = mount({ $, S, put, row, num, sgn, usd, susd, pct, px, big, cls, esc, hhmm, dt, age, coin, cmd, toast, openMarket });
const guide = mountGuide({ $, S, put, coin, toast }); S.powod = guide.reason; S.ruchy = guide.moves;
const kon = mountKonkurs({ $, S, put, row, num, usd, pct, cls, esc, hhmm, coin });
const komp = mountKompas({ $, S, put, row, num, usd, susd, pct, cls, esc, hhmm, dd, age, coin, toast, kon });
const hex = mountHexa({ $, S, put, row, num, usd, susd, pct, cls, esc, hhmm, coin, age, kon });
const pil = mountPilot({ $, S, put, row, num, usd, susd, cls, esc, hhmm, dd, cmd });
const scalp = mountScalp({ $, S, put, row, num, usd, susd, pct, px, cls, esc, hhmm, coin, cmd, beep: f => beep(f) });
const swarm = new Swarm($('#swarm-bg'), $('#swarm'), {
  fmt: { px, pct, usd0: x => tr(usd(x, 0)), name: tr },
  onHover(h, m) {
    const t = $('#tip'); if (!h) { t.hidden = true; return; } t.hidden = false;
    if (h.core) put(t, `<b>Kaelia, Królowa</b>Kapitał ${usd(swarm.eq)}<br><span class="dim">Kliknij, żeby wejść na naradę.</span>`); else if (h.bee?.port) { const L = h.bee.port, F = L.filter(p => p.fund); put(t, `<b>${h.bee.name}</b>${F.length ? `${F.length} pozycji, <span class="${cls(F.reduce((a, p) => a + p.pnl, 0))}">${susd(F.reduce((a, p) => a + p.pnl, 0))}</span>` : `${L.length} pozycji na sucho`}`); }
    else if (h.bee) { const b = h.bee; put(t, `<b>${esc(b.name)}</b>${b.pos ? `${side(b.dir)} ${coin(b.node)}, <span class="${cls(b.fund ? b.pnl : b.sPnl)}">${b.fund ? susd(b.pnl) : pct(b.sPnl, 2) + ' na sucho'}</span><br><span class="dim">${esc(b.pos.whyIn)}</span>` : `${fam(b.agent.fam)}, ${b.agent.tf}. Czeka na sygnał.`}`); }
    else { const n = h.node, k = S.st.pos.filter(p => p.sym === n.sym); put(t, `<b>${n.name}</b>${n.px ? px(n.px) + ' $, doba ' + pct(n.ch) : ''}<br>Obrót 24 h: ${big(n.vol)} $<br>Kupujący: ${Math.round(100 * n.flow[0] / (n.flow[0] + n.flow[1]))}%<br>Agenci z pozycją: ${k.length}`); }
    const w = t.offsetWidth, W = $('.stage').clientWidth; t.style.left = Math.min(W - w - 8, m[0] + 16) + 'px'; t.style.top = Math.max(6, m[1] - 20) + 'px';
  },
  onPick(h) { if (h.core) location.hash = 'narada'; else if (h.bee?.port) location.hash = h.bee.name === 'Hexa' ? 'hexa' : 'kompas'; else if (h.bee) h.bee.pos?.desk ? openPos(h.bee.pos.key) : openAgent(h.bee.id); else { cSel.sym = h.node.sym; location.hash = 'rynek'; } },
});
const prices = (sym, tf, n) => fetch(`/api/${known(sym) ? 'candles' : 'hot'}?sym=${sym}&tf=${tf}&n=${n}`).then(r => r.json());
const centrala = mountCentrala({ $, S, put, num, usd, susd, pct, cls, coin, esc, tr, age, when: dt, prices, theme, onPick: p => p.fund || p.desk ? openPos(p.key) : openAgent(p.id) }), pro = mountPro({ $, S, put, row, num, usd, susd, pct, px, big, cls, side, coin, theme });
// Na stronie publicznej mapa dostaje licznik, ruch na niciach i podpisy. Na komputerze z botem ten plik nie jest nawet pobierany.
swarm.hexa = hexa;
let rich = null; if (document.querySelector('#zdalny')) import('./roj-strona.js').then(m => { rich = m.enrich(swarm, { S, coin, stage: $('.stage') }); window.__roj = rich; }).catch(() => {}), import('./liczniki.js').then(m => { window.__liczniki = m.roll(document.body); }).catch(() => {});
addEventListener('motyw', dress);

document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-agent],tr[data-id]'); if (!b) return; const d = b.dataset;
  if (d.motyw) { setTheme(d.motyw); if (S.drawer === 'ctl') drawCtl(); }
  else if (d.agent) openAgent(d.agent); else if (d.pos) openPos(d.pos); else if (d.close) cmd({ cmd: 'close', key: d.close }, 'Pozycja zamknięta'); else if ('x' in d) shut();
  else if (d.stake) cmd({ cmd: 'stake', value: d.stake }, 'Stawki zmienione'); else if (d.mode) cmd({ cmd: 'mode', value: d.mode }, 'Tryb zmieniony');
  else if (d.profile) cmd({ cmd: 'profile', value: d.profile }, 'Profil zmieniony'); else if (d.sym) pickSym(d.sym); else if (d.tf) { cSel.tf = d.tf; drawSyms(S.p); candles(); }
  else if (d.af) { aF = d.af; drawAgents(); } else if (d.jf) { jF = d.jf; drawLog(); }
  else if (d.pin) { if (await cmd({ cmd: 'pin', id: d.pid, value: d.pin === '1' }, d.pin === '1' ? 'Agent wpuszczony do funduszu' : 'Wymuszenie cofnięte')) openAgent(d.pid); } else if (d.retire) { if (await cmd({ cmd: 'retire', id: d.retire }, 'Agent odwołany')) shut(); }
  else if (b.id === 'pause') cmd({ cmd: S.st.settings.paused || S.st.halt ? 'resume' : 'pause' }); else if (b.id === 'flat') cmd({ cmd: 'flatten' }, 'Fundusz jest w gotówce');
  else if (b.id === 'ctl') { if (S.drawer === 'ctl') shut(); else if (S.st) { S.drawer = 'ctl'; last.delete($('#drawer')); $('#drawer').hidden = false; b.setAttribute('aria-expanded', 'true'); drawCtl(); } }
  else if (b.id === 'reset') { if (!S.sure) { S.sure = true; setTimeout(() => { S.sure = false; if (S.drawer === 'ctl') drawCtl(); }, 4000); drawCtl(); } else { S.sure = false; if (await cmd({ cmd: 'reset' }, 'Konto demo wyzerowane')) { S.trades = []; equity(); drawLog(); } } }
  else if (d.id) openAgent(d.id);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.drawer) shut(); if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('g[data-agent]')) { e.preventDefault(); openAgent(e.target.closest('g').dataset.agent); } });
document.addEventListener('change', e => { const t = e.target; if (t.dataset.mk) cmd({ cmd: 'market', sym: t.dataset.mk, value: t.checked }); else if (t.id === 'power') cmd({ cmd: 'power', value: +t.value }, 'Moc zmieniona'); else if (t.id === 'snd') { localStorage.setItem('roj-sound', t.checked ? '1' : '0'); beep(660); } });
// Wieść o nowej strategii na Pulpicie, dopóki ktoś jej nie zamknie
const seenNews = k => { try { return k ? localStorage.setItem('kaelia-wiesc', k) : localStorage.getItem('kaelia-wiesc'); } catch { return null; } };
function news() {
  const L = S.kompas?.lead, box = $('#wiesc'), on = S.view === 'roj' && L?.on && L.hexa && seenNews() !== String(L.t) && news.off !== L.t; box.hidden = !on; if (!on) return;
  put('#wiesc', `<p><b>Nowa strategia: Hexa.</b> Wygrała konkurs i od ${new Date(L.t).toLocaleDateString(DAY, { day: 'numeric', month: 'long' })} gra całym kontem. To Kwartet Plus z dwoma dodatkami.</p><a href="#hexa">Jak gra Hexa</a><a href="#konkurs">Zobacz konkurs</a><button data-wiesc="${L.t}">Zamknij</button>`);
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-wiesc]'); if (b) { news.off = +b.dataset.wiesc; seenNews(b.dataset.wiesc); news(); } });
addEventListener('hashchange', route);

const es = new EventSource('/api/stream'), on = (n, f) => es.addEventListener(n, e => f(JSON.parse(e.data)));
on('hello', h => { S.meta = h.meta; S.log = h.log; S.trades = h.trades; swarm.markets(h.meta.markets); route(); });
on('slowa', setWords);
on('state', s => { S.down = false; const first = !S.st?.ready && s.ready; S.st = s; drawState(); if (first) route(); });
on('tick', d => { S.p = d.p; swarm.tick(d); centrala.tick(d); scalp.lanes(); if (S.view === 'rynek') { drawSyms(d.p); if (d.p[cSel.sym]) liveBar(d.p[cSel.sym][0]); drawBook(d.b); } });
for (const k in ai.events) on(k, ai.events[k]);
for (const k in scalp.events) on(k, scalp.events[k]);
for (const k in komp.events) on(k, komp.events[k]);
// Kto gra kontem, wiadomo dopiero stąd, więc podpisy pozycji i robotów rysują się jeszcze raz
let grala = false; on('kompas', () => { if (hexa() === grala) return; grala = hexa(); if (S.st?.ready) drawState(); });
for (const k in pil.events) on(k, pil.events[k]);
for (const k in guide.events) on(k, guide.events[k]);
on('evo', e => { S.evo = e; drawEvo(); });
on('journal', e => { S.log.push(e); if (S.log.length > 400) S.log.shift(); drawLog(); centrala.event(e); if (e.kind === 'wejscie') beep(e.dir > 0 ? 620 : 410); if (e.kind === 'wyjscie') { beep(e.net > 0 ? 780 : 300); if (e.net > 0) setTimeout(() => beep(1040), 90); } });
on('trade', t => { S.trades.push(t); marks(); drawLog(); rich?.trade(t); });
on('entry', d => { marks(); rich?.entry(d); });
es.onerror = () => { S.down = true; $('#net').textContent = 'Silnik nie odpowiada'; $('#net').classList.remove('up'); };
setInterval(() => { if (S.view === 'roj' && S.st?.ready) equity(); }, 60_000);
