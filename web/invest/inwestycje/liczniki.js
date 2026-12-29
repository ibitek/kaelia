// Liczby na stronie publicznej: przewijają się tylko te cyfry, które się zmieniły. Na komputerze z botem ten plik się nie ładuje.
const WHERE = '.big.num,.duo dd,.rows dd,.goal b,.play b,.why span,#inplay,.rojopis .ile,.rojopis .wyn,.panel td.n', NOT = '#v-rynek *,.feed *,#chat *,time', TIME = 520, MOST = 24;
const digits = t => Number(t.replace(/\D/g, '')) * (/[−-]/.test(t) ? -1 : 1);
/** Znaki nowej liczby, a przy cyfrach, które się zmieniły, także stara cyfra. Cyfry porównujemy od końca. */
export function diff(a, b) {
  const A = [...a].filter(c => /\d/.test(c)), out = []; let i = A.length; for (const c of [...b].reverse()) { if (!/\d/.test(c)) { out.unshift({ c }); continue; } const o = A[--i]; out.unshift(o === c ? { c } : { c, o: o ?? '' }); } return out;
}
export const fits = t => t.length <= 32 && /\d/.test(t) && !/\d:\d/.test(t); // godziny i odliczanie nie są licznikami

export function roll(root) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null; const busy = new Map(); let n = 0;
  function run(el, old, now) {
    const f = document.createDocumentFragment(); let plain = ''; const flush = () => { if (!plain) return; const p = document.createElement('x-n'); p.dataset.raw = ''; p.textContent = plain; f.append(p); plain = ''; }; // data-raw: tłumacz nie może poprawiać kawałków liczby, bo z $3,892 zrobiłby $3.892
    for (const { c, o } of diff(old, now)) { if (o === undefined) { plain += c; continue; } flush(); const s = document.createElement('span'), x = document.createElement('i'), y = document.createElement('i'); s.dataset.raw = ''; s.className = digits(now) >= digits(old) ? 'rol' : 'rol dn'; x.textContent = c; y.textContent = o; y.setAttribute('aria-hidden', 'true'); s.append(x, y); f.append(s); } flush();
    const job = { now }; busy.set(el, job); el.replaceChildren(f); n++;
    setTimeout(() => { if (busy.get(el) !== job) return; busy.delete(el); if (el.querySelector('.rol')) { el.textContent = now; ob.takeRecords(); } }, TIME);
  }
  const ob = new MutationObserver(R => {
    const L = new Map(); for (const r of R) { const el = r.type === 'characterData' ? r.target.parentElement : r.target; if (!el || L.has(el) || !el.matches?.(WHERE) || el.matches(NOT)) continue; const old = busy.get(el)?.now ?? (r.type === 'characterData' ? r.oldValue : r.removedNodes.length === 1 && r.removedNodes[0].nodeType === 3 ? r.removedNodes[0].data : null); if (old) L.set(el, old); }
    if (document.hidden || document.documentElement.dataset.motyw === 'pro') { for (const el of L.keys()) busy.delete(el); return; }
    // Najpierw same odczyty położenia, potem zmiany, żeby przeglądarka nie liczyła układu w kółko
    const go = []; for (const [el, old] of L) { const now = el.textContent; if (el.childElementCount || !fits(now) || !fits(old) || now === old) { busy.delete(el); continue; } const b = el.getBoundingClientRect(); if (b.width && b.bottom > 0 && b.top < innerHeight && go.length < MOST) go.push([el, old, now]); else busy.delete(el); }
    for (const x of go) run(...x); ob.takeRecords();
  });
  ob.observe(root, { subtree: true, childList: true, characterData: true, characterDataOldValue: true }); return { get n() { return n; }, get busy() { return busy.size; } };
}
