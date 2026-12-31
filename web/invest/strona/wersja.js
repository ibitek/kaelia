// Karta otwarta od wczoraj pokazywałaby stare teksty. Strona sprawdza więc co kwadrans i po powrocie do karty, czy jest nowa wersja, i wtedy sama się odświeża.
const ask = async () => { try { const r = await fetch('/strona/wersja.txt', { cache: 'no-store' }); return r.ok ? (await r.text()).trim() : ''; } catch { return ''; } };
// Nie przerywa pisania: czeka, aż pole tekstowe będzie puste i nikt w nim nie stoi
export const calm = d => !['TEXTAREA', 'INPUT'].includes(d.activeElement?.tagName) && ![...d.querySelectorAll('textarea')].some(x => x.value.trim());
export const stale = (first, now) => !!first && !!now && first !== now;
if (typeof document !== 'undefined') {
  let first = '', last = 0; const look = async () => { if (document.hidden || Date.now() - last < 60_000) return; last = Date.now(); const v = await ask(); if (!first) { first = v; return; } if (stale(first, v) && calm(document)) location.reload(); };
  look(); setInterval(look, 15 * 60_000); document.addEventListener('visibilitychange', look);
}
