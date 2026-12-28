// Motyw ekranu: domyślny, mroczny albo profesjonalny. To ustawienie samej przeglądarki, bot o nim nie wie, więc działa też w publicznym podglądzie.
export const THEMES = { domyslny: ['Domyślny', '#0c0e12'], mroczny: ['Mroczny', '#07080a'], pro: ['Profesjonalny', '#f3f5f8'] };
const KEY = 'kaelia-motyw', html = globalThis.document?.documentElement;
const ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
export const theme = () => html?.dataset.motyw || 'domyslny';
export function setTheme(k, save = true) {
  if (!THEMES[k]) k = 'domyslny'; if (k === 'domyslny') delete html.dataset.motyw; else html.dataset.motyw = k; if (save) ls(KEY, k);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[k][1]);
  for (const b of document.querySelectorAll('[data-motywy] button')) b.setAttribute('aria-pressed', b.dataset.motyw === k);
  dispatchEvent(new Event('motyw'));
}
// Adres z ?motyw=mroczny otwiera ekran od razu w tym motywie, na przykład do nagrania, i nie zmienia zapamiętanego wyboru
if (html) { const ask = new URLSearchParams(location.search).get('motyw'); setTheme(THEMES[ask] ? ask : ls(KEY), false); }
