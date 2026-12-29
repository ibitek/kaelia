// Język ekranu: domyślnie angielski, polski po kliknięciu PL. Napisy programu powstają po polsku i tu zamieniają się na angielskie, zanim przeglądarka je pokaże.
// Teksty AI są po angielsku, a ich polskie wersje przysyła bot (server/ai/speak.js).
// Słownik jest w en.js. Znak # to dowolna liczba, a {} dowolny tekst, tłumaczony osobno.
import { TEXT } from './en.js';
const ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } }, ask = globalThis.location ? new URLSearchParams(location.search).get('lang') : null;
export const EN = (ask || ls('kaelia-lang')) !== 'pl', LOC = EN ? 'en-US' : 'pl-PL', DAY = EN ? 'en-GB' : 'pl-PL';
const NUM = '(?:(?<![\\p{L}\\d])[+−-])?(?:\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?!\\d)|\\d{1,3}(?:,\\d{3})+(?![\\d])|\\d+)(?:[.,]\\d+)?', RN = new RegExp(NUM, 'gu'), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const D = new Map(), P = [];
for (const l of TEXT.split('\n')) { const i = l.indexOf(' => '); if (i < 1) continue; const k = l.slice(0, i).trim(), v = l.slice(i + 4).trim(); if (k.includes('{}')) P.push([new RegExp('^' + esc(k).replaceAll('\\{\\}', '(.+?)').replaceAll('#', `(${NUM})`) + '$', 'su'), k, v]); else D.set(k, v); }
const rank = k => (k.startsWith('{}') ? 0 : 1000) + k.replaceAll('{}', '').length; P.sort((a, b) => rank(b[1]) - rank(a[1])); // najpierw wzory ze stałym początkiem, potem te, w których jest najwięcej stałego tekstu
// 1 234,5 -> 1,234.5
export function number(s) { if (/^[^,]*\.\d+$/.test(s) && !/[ \u00a0\u202f]/.test(s)) return s; if (/^[+−-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) return s; let [a, b] = s.split(','); a = a.replace(/[ \u00a0\u202f]/g, '').replace(/\B(?=(\d{3})+$)/g, m => /[ \u00a0\u202f]/.test(s) ? ',' : m); return b === undefined ? a : a + '.' + b; }
// kwoty: 5 $ -> $5, 2 mld $ -> $2B
const MON = 'stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia', DATES = new RegExp(`^([^ ,.]+ \\d{1,2} (?:${MON})(?:, [^ ,.]+ \\d{1,2} (?:${MON}))*)(?:\\. (.+))?$`, 'su');
const money = s => s.replace(/([+−-]?)(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|[\d.,]*\d)[ \u00a0](?:(mld|mln|tys\.)(?:[ \u00a0](\$))?|(\$))/g, (m, sg, n, u, d1, d2) => sg + (d1 || d2 ? '$' : '') + n + ({ mld: 'B', mln: 'M', 'tys.': 'K' }[u] || '')).replace(/([\d.])[ \u00a0]zł/g, '$1 PLN');
const seen = new Map(); export const missing = new Set();
function look(s) {
  const nums = []; const k = s.replace(RN, m => { nums.push(number(m)); return '#'; }); let v = D.get(k); if (v !== undefined) { let i = 0; return v.replace(/#(\d)|#/g, (m, n) => nums[n ? n - 1 : i++] ?? ''); }
  if (!/\p{L}{2}/u.test(k.replace(/mld|mln|tys\.|zł/g, ''))) return s.replace(RN, number);
  if (/^(wysokie|niskie) „/.test(s)) return s.replace(/(wysokie|niskie) „([^”]+)” z (\d+) dni(?: na tle (\d+) dni)?/g, (m, h, n, a, b) => `${h === 'niskie' ? 'low' : 'high'} "${tr(n)}" over ${a} days${b ? ` against ${b}` : ''}`).replaceAll(' i ', ' and '); // przepis z laboratorium
  const dt = s.match(DATES); if (dt) return dt[1].replace(/(\d{1,2}) (\p{L}+)/gu, (m, d, x) => D.has(x) ? `${D.get(x)} ${d}` : m) + (dt[2] ? '. ' + tr(dt[2]) : ''); // „SKYAI 5 stycznia, HOME 7 stycznia. Mamy tam pozycje…”
  if (/^(?:Long|Short|Zamyka long|Zamyka short), gdy: .+\.$/.test(s)) return s.replace(/(Long|Short|Zamyka long|Zamyka short), gdy: (.+?)\.(?= (?:Long|Short|Zamyka)|$)/g, (m, h, c) => `${h.replace('Zamyka', 'Closes')} when: ${c.split(' oraz ').map(tr).join(' and ')}.`); // reguły strategii z klocków
  for (const [r, key, en] of P) { const m = r.exec(s); if (!m) continue; const g = m.slice(1), kinds = key.match(/\{\}|#/g), T = [], N = []; g.forEach((x, i) => kinds[i] === '#' ? N.push(number(x)) : T.push(tr(x))); let a = 0, b = 0; return en.replace(/\{(\d)?\}|#(\d)?/g, (m, t, n) => m[0] === '{' ? T[t ? t - 1 : a++] ?? '' : N[n ? n - 1 : b++] ?? ''); }
  return null;
}
// Tłumaczenia tekstów AI. Tekst ucięty znakiem „…” dostaje tak samo uciętą wersję pełnego tłumaczenia.
const W = new Map(), partial = new Map(); let misses = 0; const cut = (v, n) => v.length <= n ? v : v.slice(0, n).replace(/\s+\S*$/, '') + '…', short = (k, p) => cut(W.get(k), Math.round(p.length * W.get(k).length / k.length));
function word(t) { const v = W.get(t); if (v !== undefined) return v; if (t.length > 20 && t.endsWith('…')) { const p = t.slice(0, -1).trimEnd(); for (const k of W.keys()) if (k.startsWith(p)) return short(k, p); } return null; }
// Po polsku: angielskie zdanie AI bywa wklejone w środek polskiego napisu programu
function inside(t) {
  let v = t; for (const [k, x] of W) { if (k.length > 11 && v.includes(k)) v = v.replaceAll(k, () => x); }
  for (let i = v.indexOf('…'); i > 20; i = v.indexOf('…', i + 1)) for (const k of W.keys()) { if (k.length < 24) continue; const j = v.indexOf(k.slice(0, 20)); if (j < 0 || j >= i || !k.startsWith(v.slice(j, i).trimEnd())) continue; const x = short(k, v.slice(j, i)); v = v.slice(0, j) + x + (x.endsWith('…') ? '' : '…') + v.slice(i + 1); i = j + x.length; break; }
  return v;
}
export function setWords(L) { W.clear(); for (const [k, v, to] of L || []) if (!to || to === (EN ? 'en' : 'pl')) W.set(k, v); if (EN) { for (const t of missing) seen.delete(t); for (const [v, t] of partial) { seen.delete(v); seen.delete(t); } } else seen.clear(); missing.clear(); done = new WeakMap(); if (globalThis.document) trDom(document.body); }
// Dla bota: te kawałki napisu, których słownik nie zna
export function leaves(s) { seen.clear(); missing.clear(); tr(s); const L = [...missing]; missing.clear(); return L; }
// AI pisze po angielsku, ale wtrąca polskie imiona agentów i kwoty zapisane po polsku
const WHO = 'Królowa|Szef|Zwiadowca|Meteorolog|Kartograf|Tropiciel|Wynalazca|Strażnik|Dyżurny|Łowca|Kompas|Zespół|Kwartet|Dopłaty|Popyt', WHO_R = new RegExp(`(?<![\\p{L}„"])(${WHO})(?!\\p{L})`, 'gu');
const names = s => /(?<!\p{L})(the|and|is|are|with|of)(?!\p{L})/iu.test(s) ? money(s.replace(WHO_R, m => D.get(m) || m)) : s;
const keepSrc = (v, t) => { if (partial.size > 3000) partial.clear(); partial.set(v, t); };
function polish(s) { const t0 = s.trim(); if (t0.length < 6 || !W.size) return s; const t = partial.get(t0) || t0; let v = seen.get(t); if (v === undefined) { const c = t.replace(/\s+/g, ' '); v = word(c) ?? (/[a-z]{3}/i.test(c) ? inside(c) : c); if (v === c) v = t; else keepSrc(v, t); if (seen.size > 6000) seen.clear(); seen.set(t, v); } return v === t0 ? s : s.slice(0, s.indexOf(t0[0])) + v + s.slice(s.trimEnd().length); }
export function tr(s) {
  if (!s) return s; if (!EN) return polish(s); const t0 = s.trim(); if (!t0) return s; const t = partial.get(t0) || t0, m0 = misses; let v = seen.get(t); if (v === undefined) { v = look(t.replace(/\s+/g, ' ').replace(/(\p{L}|[.,:;%$)])\u00a0/gu, '$1 ')); if (v == null) { v = word(t.replace(/\s+/g, ' ')); if (v == null) { v = W.size && t.length > 14 ? inside(t) : t; if (v !== t) keepSrc(v, t); else if (/\p{Ll}{3}/u.test(t)) { missing.add(t); misses++; v = names(t); if (v !== t) keepSrc(v, t); } } } else { v = money(v); if (misses > m0 && v !== t) keepSrc(v, t); } if (seen.size > 6000) seen.clear(); seen.set(t, v); seen.set(v, v); }
  return v === t0 ? s : s.slice(0, s.indexOf(t0[0])) + v + s.slice(s.trimEnd().length);
}
const RAW = 'script,style,[data-raw]', ATT = ['title', 'placeholder', 'aria-label']; let done = new WeakMap();
const one = n => { if (done.get(n) === n.data) return; const v = tr(n.data); if (v !== n.data) n.data = v; done.set(n, v); };
export function trDom(root) {
  if (root.nodeType === 3) { if (!root.parentElement?.closest(RAW)) one(root); return; } if (root.nodeType !== 1 || root.closest(RAW)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && n.matches(RAW) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); let n = root; do { if (n.nodeType === 3) one(n); else for (const a of ATT) { const v = n.getAttribute(a); if (v) { const x = tr(v); if (x !== v) n.setAttribute(a, x); } } } while (n = w.nextNode());
}
// Przycisk w nagłówku i nasłuch na napisy, które ekran wstawia poza funkcją put
export function start() {
  const b = document.querySelector('#lang'); if (b) { b.innerHTML = `<span${EN ? ' class="on"' : ''}>EN</span><span${EN ? '' : ' class="on"'}>PL</span>`; b.setAttribute('aria-label', EN ? 'Przełącz na polski' : 'Switch to English'); b.lang = EN ? 'pl' : 'en'; b.addEventListener('click', () => { ls('kaelia-lang', EN ? 'pl' : 'en'); const u = new URL(location.href); u.searchParams.delete('lang'); if (!ls('kaelia-lang') || ls('kaelia-lang') !== (EN ? 'pl' : 'en')) u.searchParams.set('lang', EN ? 'pl' : 'en'); if (u.href === location.href) location.reload(); else { history.replaceState(null, '', u); location.reload(); } }); }
  document.documentElement.lang = EN ? 'en' : 'pl'; trDom(document.body); document.documentElement.dataset.ready = '';
  new MutationObserver(L => { for (const m of L) if (m.type === 'childList') m.addedNodes.forEach(n => trDom(n)); else if (m.type === 'characterData') trDom(m.target); else if (!m.target.closest(RAW)) { const v = m.target.getAttribute(m.attributeName), x = v && tr(v); if (x && x !== v) m.target.setAttribute(m.attributeName, x); } }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATT });
}
