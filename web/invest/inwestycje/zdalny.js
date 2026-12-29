// Nakładka dla usekaelia.xyz. Ekran bota działa tu bez zmian, tylko zamiast połączenia z komputerem dostaje podpisane paczki z /api/live.
// Każde polecenie kończy się odmową w przeglądarce, a po stronie serwera nie ma czego wywołać. Wyjątkiem jest pytanie do przewodnika: idzie do skrzynki /api/ask, a przewodnik umie tylko czytać.
import { DAY } from './i18n.js';
const API = '/api/live', BEAT = 2000, OWNER = 'To podgląd. Sterować może tylko właściciel.';
const nativeFetch = window.fetch.bind(window), wait = ms => new Promise(r => setTimeout(r, ms)), reply = (o, code = 200) => new Response(JSON.stringify(o), { status: code, headers: { 'content-type': 'application/json' } });
const D = { full: null, mid: null, more: null, fast: null, p: {} }, $ = s => document.querySelector(s); let focus = 'BTCUSDT', src = null, born = Date.now(), seenN = 0, hello = 0, timers = [];
const pack = async (k, v) => { const r = await nativeFetch(`${API}?k=${k}${v ? '&v=' + v : ''}`); if (!r.ok) throw new Error('kod ' + r.status); return r.json(); };
const until = async (f, ms = 20_000) => { const end = Date.now() + ms; while (!f() && Date.now() < end) await wait(150); return f(); };

// ---------- pytania gościa ----------
const THREAD = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
const WHY = { tekst: 'Napisz pytanie na 2 do 400 znaków.', szybko: 'Za szybko. Odczekaj dwie minuty i spytaj znowu.', kolejka: 'Teraz pyta kilka osób naraz. Spróbuj za chwilę.', dzien: 'Na dziś wykorzystano limit pytań. Gotowe pytania działają zawsze.' }, OFF = 'Nie mogę teraz odebrać pytania. Gotowe pytania działają zawsze.';
async function question(text) {
  if (!D.fast || Date.now() - D.fast.t > 200_000) return reply({ error: OFF }, 503); let r, j = {}; try { r = await nativeFetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, thread: THREAD }) }); j = await r.json(); } catch {}
  if (!r?.ok || !j.id) return reply({ error: WHY[j.error] || OFF }, r?.ok === false ? r.status : 503); emit('gChat', { id: j.id, t: Date.now(), who: 'gosc', text }); answer(j.id); return reply({ ok: true });
}
async function answer(id) {
  const end = Date.now() + 80_000; await wait(3000);
  while (Date.now() < end) { try { const r = await nativeFetch('/api/ask?id=' + id), m = r.ok ? await r.json() : {}; if (typeof m.text === 'string') return emit('gChat', { ...m, who: 'kaelia', t: Date.now() }); } catch {} await wait(1500); }
  emit('gChat', { id: id + 'x', t: Date.now(), who: 'kaelia', plain: true, text: document.documentElement.lang === 'en' ? 'I did not manage to answer this time. Try again, or click one of the ready questions below.' : 'Tym razem nie zdążyłam odpowiedzieć. Spróbuj jeszcze raz albo kliknij jedno z gotowych pytań.' });
}

// ---------- to, o co ekran pyta sam ----------
const FAPI = 'https://fapi.binance.com/fapi/v1/', okSym = s => /^[A-Z0-9\u4e00-\u9fff_]{2,40}$/.test(s);
window.fetch = async (url, o = {}) => {
  const u = new URL(String(url), location.href); if (u.origin !== location.origin || !u.pathname.startsWith('/api/')) return nativeFetch(url, o); const q = u.searchParams;
  if ((o.method || 'GET') !== 'GET') { let c = {}; try { c = JSON.parse(o.body); } catch {} if (u.pathname === '/api/pytanie') return question(String(c.text || '').trim()); if (c.cmd === 'focus') { focus = c.sym; depth(); return reply({ ok: true }); } return reply({ error: OWNER }, 403); }
  if (u.pathname === '/api/equity') { await until(() => D.full); const e = [...(D.full?.equity || [])], f = D.fast?.state; if (f && e.length && D.fast.t > e.at(-1)[0]) e.push([D.fast.t, +f.fund.eq.toFixed(2), +(f.bench || e.at(-1)[2]).toFixed(2)]); return reply(e); }
  if (u.pathname === '/api/candles' || u.pathname === '/api/hot') { const s = q.get('sym'), n = Math.min(1500, +q.get('n') || 500); if (!okSym(s)) return reply([]); try { const r = await nativeFetch(`${FAPI}klines?symbol=${encodeURIComponent(s)}&interval=${encodeURIComponent(q.get('tf'))}&limit=${n}`); return reply(r.ok ? (await r.json()).map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], +k[7]]) : []); } catch { return reply([]); } }
  if (u.pathname === '/api/agent') { await until(() => D.more); const a = D.more?.agents[q.get('id')]; return a ? reply(a) : reply({ error: 'Nie ma takiego agenta' }, 404); }
  if (u.pathname === '/api/circle') { await until(() => D.more); const id = q.get('id'), c = D.mid?.circle?.id === id ? D.mid.circle : D.more?.circles.find(c => c.id === id); return c ? reply(c) : reply({ error: 'Nie ma takiej narady' }, 404); }
  return reply({ error: 'Nie znaleziono' }, 404);
};

// Bot śledzi księgę tylko swojego rynku. Gdy oglądający wybierze inny, przeglądarka pyta Binance sama.
let book = null; async function depth() {
  clearTimeout(depth.t); const s = focus; if (document.hidden || location.hash !== '#rynek' || !okSym(s) || D.botBook === s) { book = null; depth.t = setTimeout(depth, 2500); return; }
  try { const r = await nativeFetch(`${FAPI}depth?symbol=${encodeURIComponent(s)}&limit=20`); if (r.ok && s === focus) { const b = await r.json(), f = L => L.slice(0, 12).map(x => [+x[0], +x[1]]); book = { s, b: f(b.bids), a: f(b.asks) }; } } catch {} depth.t = setTimeout(depth, 2500);
}

// ---------- paczki zamienione na zdarzenia, których ekran i tak słucha ----------
class Remote { constructor() { this.L = {}; src = this; setTimeout(loop); } addEventListener(n, f) { (this.L[n] ||= []).push(f); } }
window.EventSource = Remote;
const emit = (n, d) => { if (d === undefined) return; const e = { data: JSON.stringify(d) }; for (const f of src.L[n] || []) try { f(e); } catch (x) { console.error(n, x); } };
const was = {}; const changed = (n, d) => { const j = JSON.stringify(d); if (d === undefined || was[n] === j) return; was[n] = j; emit(n, d); };

function state() {
  const f = D.fast.state, F = D.full.state, live = new Set(f.pos.map(p => p.key)), now = p => D.p[p.sym]?.[0] ?? p.now;
  emit('state', { ...f, agents: F.agents, pos: [...f.pos, ...F.pos.filter(p => !p.fund && !p.want && !live.has(p.key)).map(p => ({ ...p, now: now(p) }))] });
}
function play(T) {
  timers.forEach(clearTimeout); timers = []; const step = BEAT / Math.max(1, T.length);
  T.forEach((x, i) => timers.push(setTimeout(() => { D.p = { ...D.p, ...x.p }; if (x.b) D.botBook = x.b.s; const b = x.b?.s === focus ? x.b : book?.s === focus ? book : x.b; const p = book?.s === focus && !D.p[focus] ? { ...D.p, [focus]: [(book.a[0][0] + book.b[0][0]) / 2, 0, 0, 0] } : D.p; emit('tick', { p, u: x.u || {}, l: x.l || [], ...(b && { b }) }); }, i * step)));
}
async function beat() {
  const f = await pack('fast'); if (D.fast && f.t <= D.fast.t) return; const gap = !D.fast || f.t - D.fast.t > 80_000;
  const need = []; if (!D.full || f.full > D.full.t) need.push(pack('full', f.full).then(x => { D.full = x; })); if (!D.mid || f.mid > D.mid.t) need.push(pack('mid', f.mid).then(x => { D.mid = x; }));
  if (D.full && D.mid) await Promise.allSettled(need); else await Promise.all(need); D.fast = f; if (f.ticks[0]) D.p = { ...D.p, ...f.ticks[0].p };
  if (gap || !hello) { hello = D.full.t; seenN = 0; emit('hello', D.full.hello); }
  changed('slowa', D.full.slowa); changed('przewodnik', D.full.przewodnik); state(); changed('scalps', f.scalps); changed('news', D.full.news); for (const k of ['evo', 'radar', 'kuznia', 'lab', 'kompas', 'pilot', 'ai', 'chatLog', 'circle']) changed(k, D.mid[k]);
  for (const x of f.once) if (x.n > seenN && x.t > hello) emit(x.e, x.d); seenN = Math.max(seenN, ...f.once.map(x => x.n), 0); play(f.ticks);
  if (!D.more || f.more > D.more.t) pack('more', f.more).then(x => { D.more = x; }).catch(() => {});
}
async function loop() {
  for (;;) { const t = Date.now(); if (!document.hidden) { try { await beat(); loop.bad = 0; } catch { loop.bad = (loop.bad || 0) + 1; } fresh(); } await wait(Math.max(400, (loop.bad > 2 ? 8000 : BEAT) - (Date.now() - t))); }
}

// ---------- pasek na górze ----------
document.addEventListener('visibilitychange', () => { if (!document.hidden) born = Date.now(); });
function fresh() {
  const b = $('#zdalny'), age = D.fast ? Date.now() - D.fast.t : Infinity, live = age < 25_000; document.body.classList.toggle('stoi', !live && D.fast != null);
  if (live) { b.hidden = true; return; } if (Date.now() - born < 4000) return; b.hidden = false; const at = D.fast && new Date(D.fast.t).toLocaleString(DAY, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  b.textContent = !D.fast ? 'Nie mogę pobrać danych. Próbuję dalej.' : age < 200_000 ? `Budzę obraz na żywo, potrwa do pół minuty. Na razie stan z ${at}.` : `Komputer z botem jest wyłączony albo nie ma internetu. Ostatni stan z ${at}.`; if (age >= 200_000) src.onerror?.();
}

// ---------- blokada wszystkiego, co coś zmienia ----------
const LOCK = '#pause,#flat,#reset,#power,[data-close],[data-stake],[data-mode],[data-profile],[data-pin],[data-retire],[data-fee],[data-unguide],[data-forget],[data-ai],[data-ask],[data-mk],[data-set],[data-sc],[data-pilot],#sayform,#chatform,#keyform,#feeform,.chkey';
let quiet; const no = e => { const x = e.target.closest?.(LOCK) || e.target.closest?.('label')?.querySelector(LOCK); if (!x || e.type === 'keydown' && ['Tab', 'Escape'].includes(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'pointerdown') return; const t = $('#toast'); t.textContent = OWNER; t.classList.add('show'); clearTimeout(quiet); quiet = setTimeout(() => t.classList.remove('show'), 2600); };
for (const n of ['click', 'submit', 'change', 'input', 'beforeinput', 'keydown', 'pointerdown', 'mousedown', 'paste', 'drop']) window.addEventListener(n, no, true);
depth();
