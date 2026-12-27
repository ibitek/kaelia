// Przełącznik języka. Ekran powstaje po polsku, a ten plik podmienia napisy na angielskie, zanim przeglądarka je pokaże.
// Słownik jest w en.js. Znak # to dowolna liczba, a {} dowolny tekst, tłumaczony osobno.
import { TEXT } from './en.js';
const ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } }, ask = globalThis.location ? new URLSearchParams(location.search).get('lang') : null;
export const EN = (ask || ls('kaelia-lang')) === 'en', LOC = EN ? 'en-US' : 'pl-PL', DAY = EN ? 'en-GB' : 'pl-PL';
const NUM = '(?:(?<![\\p{L}\\d])[+−-])?(?:\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?!\\d)|\\d{1,3}(?:,\\d{3})+(?![\\d])|\\d+)(?:[.,]\\d+)?', RN = new RegExp(NUM, 'gu'), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const D = new Map(), P = [];
for (const l of TEXT.split('\n')) { const i = l.indexOf(' => '); if (i < 1) continue; const k = l.slice(0, i).trim(), v = l.slice(i + 4).trim(); if (k.includes('{}')) P.push([new RegExp('^' + esc(k).replaceAll('\\{\\}', '(.+?)').replaceAll('#', `(${NUM})`) + '$', 'su'), k, v]); else D.set(k, v); }
const rank = k => (k.startsWith('{}') ? 0 : 1000) + k.replaceAll('{}', '').length; P.sort((a, b) => rank(b[1]) - rank(a[1])); // najpierw wzory ze stałym początkiem, potem te, w których jest najwięcej stałego tekstu
// 1 234,5 -> 1,234.5
export function number(s) { if (/^[^,]*\.\d+$/.test(s) && !/[ \u00a0\u202f]/.test(s)) return s; if (/^[+−-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) return s; let [a, b] = s.split(','); a = a.replace(/[ \u00a0\u202f]/g, '').replace(/\B(?=(\d{3})+$)/g, m => /[ \u00a0\u202f]/.test(s) ? ',' : m); return b === undefined ? a : a + '.' + b; }
// kwoty: 5 $ -> $5, 2 mld $ -> $2B
const money = s => s.replace(/([+−-]?)(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|[\d.,]*\d)[ \u00a0](?:(mld|mln|tys\.)(?:[ \u00a0](\$))?|(\$))/g, (m, sg, n, u, d1, d2) => sg + (d1 || d2 ? '$' : '') + n + ({ mld: 'B', mln: 'M', 'tys.': 'K' }[u] || '')).replace(/([\d.])[ \u00a0]zł/g, '$1 PLN');
const seen = new Map(); export const missing = new Set();
function look(s) {
  const nums = []; const k = s.replace(RN, m => { nums.push(number(m)); return '#'; }); let v = D.get(k); if (v !== undefined) { let i = 0; return v.replace(/#(\d)|#/g, (m, n) => nums[n ? n - 1 : i++] ?? ''); }
  if (!/\p{L}{2}/u.test(k.replace(/mld|mln|tys\.|zł/g, ''))) return s.replace(RN, number);
  if (/^(wysokie|niskie) „/.test(s)) return s.replace(/(wysokie|niskie) „([^”]+)” z (\d+) dni(?: na tle (\d+) dni)?/g, (m, h, n, a, b) => `${h === 'niskie' ? 'low' : 'high'} "${tr(n)}" over ${a} days${b ? ` against ${b}` : ''}`).replaceAll(' i ', ' and '); // przepis z laboratorium
  for (const [r, key, en] of P) { const m = r.exec(s); if (!m) continue; const g = m.slice(1), kinds = key.match(/\{\}|#/g), T = [], N = []; g.forEach((x, i) => kinds[i] === '#' ? N.push(number(x)) : T.push(tr(x))); let a = 0, b = 0; return en.replace(/\{(\d)?\}|#(\d)?/g, (m, t, n) => m[0] === '{' ? T[t ? t - 1 : a++] ?? '' : N[n ? n - 1 : b++] ?? ''); }
  return null;
}
export function tr(s) {
  if (!EN || !s) return s; const t = s.trim(); if (!t) return s; let v = seen.get(t); if (v === undefined) { v = look(t.replace(/\s+/g, ' ').replace(/(\p{L}|[.,:;%$)])\u00a0/gu, '$1 ')); if (v == null) { if (/\p{Ll}{3}/u.test(t)) missing.add(t); v = t; } else v = money(v); if (seen.size > 6000) seen.clear(); seen.set(t, v); seen.set(v, v); }
  return v === t ? s : s.slice(0, s.indexOf(t[0])) + v + s.slice(s.trimEnd().length);
}
// Teksty pisane przez AI i ludzi zostają w oryginale, bo nie ma ich w słowniku
const RAW = 'script,style,[data-raw]', ATT = ['title', 'placeholder', 'aria-label'], done = new WeakMap();
const one = n => { if (done.get(n) === n.data) return; const v = tr(n.data); if (v !== n.data) n.data = v; done.set(n, v); };
export function trDom(root) {
  if (!EN) return; if (root.nodeType === 3) { if (!root.parentElement?.closest(RAW)) one(root); return; } if (root.nodeType !== 1 || root.closest(RAW)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && n.matches(RAW) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); let n = root; do { if (n.nodeType === 3) one(n); else for (const a of ATT) { const v = n.getAttribute(a); if (v) { const x = tr(v); if (x !== v) n.setAttribute(a, x); } } } while (n = w.nextNode());
}
// Przycisk w nagłówku i nasłuch na napisy, które ekran wstawia poza funkcją put
export function start() {
  const b = document.querySelector('#lang'); if (b) { b.innerHTML = `<span${EN ? '' : ' class="on"'}>PL</span><span${EN ? ' class="on"' : ''}>EN</span>`; b.setAttribute('aria-label', EN ? 'Przełącz na polski' : 'Switch to English'); b.lang = EN ? 'pl' : 'en'; b.addEventListener('click', () => { ls('kaelia-lang', EN ? 'pl' : 'en'); const u = new URL(location.href); u.searchParams.delete('lang'); if (!ls('kaelia-lang') || ls('kaelia-lang') !== (EN ? 'pl' : 'en')) u.searchParams.set('lang', EN ? 'pl' : 'en'); if (u.href === location.href) location.reload(); else { history.replaceState(null, '', u); location.reload(); } }); }
  if (!EN) return; document.documentElement.lang = 'en'; trDom(document.body);
  new MutationObserver(L => { for (const m of L) if (m.type === 'childList') m.addedNodes.forEach(n => trDom(n)); else if (m.type === 'characterData') trDom(m.target); else if (!m.target.closest(RAW)) { const v = m.target.getAttribute(m.attributeName), x = v && tr(v); if (x && x !== v) m.target.setAttribute(m.attributeName, x); } }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATT });
}
