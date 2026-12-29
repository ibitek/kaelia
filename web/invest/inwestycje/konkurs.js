// Zakładka „Konkurs”: osiem strategii od 10 000 $, pięć lat historii i dalszy ciąg na żywo na jednym wykresie, a pod nim pełne tabele każdej z nich
import { DAY } from './i18n.js';
export const WHO = {
  listy: ['Kwartet', 'Czterech doradców głosuje osobno na 20 i na 30 największych monetach, a gra średnia z obu list. Dawniej nazywał się Zespół z dwóch list.', 'RAZEM6'],
  zespol: ['Zespół bez starych trendów', 'Czterech doradców z równym głosem na 30 największych monetach. Odpuszcza trendy, które trwają już za długo.', 'RAZEM5'],
  para: ['Zespół + pół Kompasu', 'Cały Zespół bez starych trendów i do tego pół Kompasu. Tak grało główne konto, zanim konkurs wygrał Kwartet.', ''],
  mocni: ['Zespół, 18 najmocniejszych', 'Ten sam Zespół, ale w każdym układzie zostawia tylko 18 najmocniejszych pozycji.', ''],
  raty: ['Zespół w ratach', 'Pierwsza wersja Zespołu, ze zwykłym Kompasem w środku.', 'RAZEM4'],
  swiezy: ['Kompas bez starych trendów', 'Sam Kompas, który odpuszcza monety po długim, starym trendzie.', 'SWIEZY'],
  wiatr: ['Kompas z zaworem', 'Sam Kompas, który gra mniej, gdy bitcoin wyraźnie idzie przeciw niemu.', 'WIATR'],
  kompas: ['Kompas', 'Kupuje monety blisko szczytów, a na słabych gra na spadek. Nowy układ raz na dobę.', 'KOMPAS'],
};
const IDS = Object.keys(WHO), TESTS = [
  ['klasyk', 'Klasyczny', '30 największych monet, zwykłe koszty'], ['twarde', 'Trudne warunki', 'Koszty trzy razy wyższe i każde zlecenie o dobę za późno'],
  ['male', 'Mniejsze monety', 'Tylko miejsca 31–60 pod względem obrotu'], ['drobne', 'Małe monety', 'Tylko miejsca 61–90, handel jest tam najdroższy'],
  ['wycofane', 'Wycofane monety', 'Tylko monety, których na giełdzie już nie ma'], ['wycofane2', 'Wycofane, trudne', 'Wycofane monety, trzy razy wyższe koszty i doba spóźnienia'], ['stare', 'Lata 2020–2022', 'Okres, na którym Zespół nie był dobierany'],
], SHORT = ['Klas.', 'Trudne', 'Mniejsze', 'Małe', 'Wycof.', 'W. trudne', '2020–22'], D = 864e5;

export function mount({ $, S, put, row, num, usd, pct, cls, esc, hhmm, coin }) {
  let H = null, asked = 0, E = null, full = null, drawn = 0, sig = '', pts = null; const ui = { range: 'all', off: new Set(), open: null, hot: null };
  const col = id => `var(--s${IDS.indexOf(id) + 1})`, dot = id => `<i class="ks" style="--c:${id === 'btc' ? 'var(--dim)' : col(id)}"></i>`, name = id => id === 'btc' ? 'Sam bitcoin' : WHO[id][0], date = (t, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(t).toLocaleDateString(DAY, { timeZone: 'UTC', ...o }), pc = x => pct(x, Math.abs(x) >= 10 ? 0 : Math.abs(x) >= 1 ? 0 : 1);
  async function load(at) {
    if (Date.now() - asked < 15_000) return; asked = Date.now();
    try { const r = await fetch(new URL('konkurs.json?v=' + (at || 0), import.meta.url)); if (!r.ok) throw new Error(r.status); H = await r.json(); } catch { return; }
    E = Object.fromEntries(IDS.map(id => { const L = [H.start]; for (const x of H.r[id]) L.push(L.at(-1) * (1 + x / 1e5)); return [id, L]; })); E.btc = H.btc.map(x => H.start * x / H.btc[0]); full = {}; sig = ''; draw(); S.redraw?.();
  }
  const live = () => { const V = S.kompas?.konkurs; return V && H && V.at === H.at ? V : null; };
  // Dzienne wyniki razem z dniami policzonymi już na żywo
  const days = id => { const V = live(); return V?.r[id]?.length ? [...H.r[id], ...V.r[id]] : H.r[id]; };
  const stats = L => { let e = 1, p = 1, dd = 0, under = 0, long = 0, m = 0, w = 0; for (const y of L) { const x = y / 1e5; e *= 1 + x; m += x; w = Math.min(w, x); if (e >= p) { p = e; under = 0; } else { dd = Math.max(dd, 1 - e / p); long = Math.max(long, ++under); } } m /= L.length; const sd = Math.sqrt(L.reduce((s, y) => s + (y / 1e5 - m) ** 2, 0) / Math.max(1, L.length - 1)); return { ret: e - 1, dd, long, worst: w, sharpe: sd ? m / sd * Math.sqrt(365) : 0 }; };
  function book(id) {
    const L = days(id), key = id + L.length; if (full[key]) return full[key]; const Y = {}, M = {}; L.forEach((x, i) => { const d = new Date((H.from + i) * D), y = d.getUTCFullYear(), m = d.getUTCMonth(); (Y[y] ||= []).push(x); ((M[y] ||= [])[m] ||= []).push(x); });
    const prod = a => a.reduce((e, x) => e * (1 + x / 1e5), 1) - 1, months = Object.fromEntries(Object.entries(M).map(([y, A]) => [y, Array.from({ length: 12 }, (_, i) => A[i] ? prod(A[i]) : null)])), all = Object.values(months).flat().filter(x => x != null);
    return full[key] = { years: Object.entries(Y).map(([y, A]) => [y, stats(A), months[y]]), all: stats(L), months, good: all.filter(x => x > 0).length / all.length, best: Math.max(...all), bad: Math.min(...all) };
  }
  const now = id => { const V = live(); return V ? id === 'btc' ? V.btc ?? E.btc.at(-1) : V.eq[id] : E[id].at(-1); }, gain = id => { const V = live(); return V ? now(id) / (id === 'btc' ? E.btc.at(-1) : V.e0[id]) - 1 : 0; };
  // Wszystkie punkty wybranego okresu: [czas, wartości w kolejności IDS i na końcu bitcoin]
  function points() {
    const V = live(), all = [...IDS, 'btc']; let P;
    if (ui.range === 'live') { if (!V) return []; P = V.pts.map(p => p); P.push([Date.now(), ...all.map(now)]); }
    else {
      const n = H.days, from = ui.range === 'year' ? n - 365 : 0, step = Math.max(1, Math.round((n - from) / 420)), t = i => (H.from + i) * D; P = []; for (let i = from; i <= n; i++) if ((n - i) % step === 0 || i === from) P.push([t(i), ...all.map(id => E[id][i])]);
      if (V) { const e = {}; IDS.forEach(id => { e[id] = V.e0[id]; }); (V.r.kompas || []).forEach((_, k) => { const q = V.pts.reduce((a, b) => Math.abs(b[0] - t(n + k + 1)) < Math.abs(a[0] - t(n + k + 1)) ? b : a); P.push([t(n + k + 1), ...IDS.map(id => e[id] *= 1 + V.r[id][k] / 1e5), q.at(-1)]); }); P.push([Date.now(), ...all.map(now)]); }
    }
    if (ui.range !== 'all' && P.length) { const z = P[0]; P = P.map(p => [p[0], ...p.slice(1).map((v, i) => v / z[i + 1] - 1)]); } return P;
  }
  const show = id => !ui.off.has(id), val = v => ui.range === 'all' ? usd(v, 0) : pct(v, ui.range === 'live' ? 2 : 1);
  function chart() {
    const box = $('#kwykres'), W = Math.max(300, box.clientWidth), Hh = W < 560 ? 300 : 430, P = pts = points(), l = ui.range === 'all' ? 84 : 58, r = 10, t = 12, b = 26, all = [...IDS, 'btc'], on = all.map((id, i) => [id, i + 1]).filter(x => show(x[0])); if (P.length < 2 || !on.length) return put('#kwykres', `<p class="empty">${P.length < 2 ? 'Pierwsze punkty na żywo pojawią się po najbliższym układzie.' : 'Włącz choć jedną strategię pod wykresem.'}</p>`);
    const y = P.flatMap(p => on.map(x => p[x[1]])), log = ui.range === 'all', f = log ? Math.log : x => x, lo = Math.min(...y), hi = Math.max(...y), pad = (f(hi) - f(lo)) * 0.04 || 0.01, a = f(lo) - pad, z = f(hi) + pad, t0 = P[0][0], t1 = P.at(-1)[0], X = v => l + (v - t0) / (t1 - t0) * (W - l - r), Y = v => t + (z - f(v)) / (z - a) * (Hh - t - b);
    let ticks; if (log) ticks = [1, 2, 5].flatMap(k => [1e3, 1e4, 1e5, 1e6, 1e7].map(q => k * q)).filter(v => f(v) > a && f(v) < z).sort((p, q) => p - q); else { const raw = (z - a) / 5, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 5, 10].find(k => k * m >= raw) * m; ticks = []; for (let v = Math.ceil(a / s) * s; v < z; v += s) ticks.push(Math.abs(v) < s / 1e6 ? 0 : v); }
    const X0 = []; if (ui.range === 'all') for (let q = new Date(t0).getUTCFullYear() + 1; Date.UTC(q, 0, 1) < t1; q++) X0.push([Date.UTC(q, 0, 1), String(q)]); else for (let i = 0; i < 4; i++) { const v = t0 + (t1 - t0) * (i + 0.5) / 4; X0.push([v, ui.range === 'live' && t1 - t0 < 4 * D ? `${date(v, { day: 'numeric', month: 'short' })}, ${hhmm(v).slice(0, 5)}` : date(v, { day: 'numeric', month: 'short' })]); }
    const path = i => P.map(p => X(p[0]).toFixed(1) + ' ' + Y(p[i]).toFixed(1)).join('L'), cut = live() && ui.range !== 'live' ? X((H.from + H.days) * D) : 0, hot = ui.hot || ui.open;
    put('#kwykres', `<svg width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Wszystkie strategie konkursu na jednym wykresie">${ticks.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--${!log && v === 0 ? 'zero' : 'rule'})"/><text x="${l - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${log ? num(v, 0) + ' $' : pct(v, ui.range === 'live' && z - a < 0.05 ? 1 : 0)}</text>`).join('')}${X0.map(([v, n]) => `<text x="${X(v).toFixed(1)}" y="${Hh - 7}" text-anchor="middle">${n}</text>`).join('')}${cut && W - r - cut > 3 ? `<rect x="${cut.toFixed(1)}" y="${t}" width="${(W - r - cut).toFixed(1)}" height="${Hh - t - b}" fill="var(--honey)" opacity=".16"/>` : ''}${on.sort((p, q) => (p[0] === hot) - (q[0] === hot)).map(([id, i]) => `<path d="M${path(i)}" fill="none" stroke="${id === 'btc' ? 'var(--dim)' : col(id)}" stroke-width="${id === hot ? 3.2 : id === 'btc' ? 1.5 : 1.8}"${id === 'btc' ? ' stroke-dasharray="5 4"' : ''} stroke-linejoin="round" opacity="${hot && id !== hot ? 0.5 : 1}"/>`).join('')}</svg>`);
    box.dataset.geo = JSON.stringify([l, r, t0, t1, W, Hh, t, b]);
  }
  function legend() {
    put('#kzakres', [['all', 'Od początku'], ['year', 'Ostatni rok'], ['live', 'Tylko na żywo']].map(([k, n]) => `<button data-kzakres="${k}" class="${ui.range === k ? 'on' : ''}" aria-pressed="${ui.range === k}">${n}</button>`).join(''));
    put('#klegenda', [...IDS, 'btc'].map(id => `<button data-kserie="${id}" aria-pressed="${show(id)}" class="${show(id) ? '' : 'off'}">${dot(id)}${name(id)}</button>`).join(''));
    put('#kopis', ui.range === 'all' ? 'Skala jest logarytmiczna: równy odstęp w górę to zawsze ten sam procent. Jasny pasek przy prawej krawędzi to część liczona już na żywo.' : ui.range === 'year' ? 'Wszystkie linie zaczynają tu od zera, więc widać, kto zarobił więcej w ostatnim roku.' : 'Wynik od chwili, gdy skończyła się historia i zaczęło się liczenie na żywo.');
  }
  const cell = (id, k) => { const T = H.tests[k][id]; return `<td class="n kp" style="--p:${((9 - T.place) / 8 * 46).toFixed(0)}%" title="${T.place}. miejsce">${num(T.sharpe, 2)}</td>`; };
  // Wygrana to nie tylko tabela: zwycięzca dostał całe konto
  const won = w => { const L = S.kompas?.lead; return w === 'listy' && L?.on ? `<p class="won">Zwycięzca dostał główne konto. Kwartet gra na nim sam od ${date(L.t, { day: 'numeric', month: 'long', timeZone: undefined })}, ${hhmm(L.t).slice(0, 5)}, ze stawką ${num(L.stake, 0)}. Wynik konta od tej chwili: <span class="${cls(L.now - L.eq)}">${pct(L.now / L.eq - 1, 2)}</span>.</p>` : ''; };
  function side() {
    const V = live(), w = H.rank[0], second = H.rank[1];
    put('#kwynik', `<h2>Wynik konkursu</h2><p class="kwin">${dot(w)}<b>${name(w)}</b></p><p class="note">${H.pts[w]} punktów na ${7 * IDS.length} możliwych. Drugie miejsce: ${name(second)}, ${H.pts[second]} punktów.</p>${won(w)}<div class="scroll"><table class="table krank"><thead><tr><th></th><th>Strategia</th><th class="n">Punkty</th><th class="n">10 000 $ → teraz</th><th class="n">Na żywo</th></tr></thead><tbody>${H.rank.map((id, i) => `<tr data-kto="${id}" class="${ui.open === id ? 'on' : ''}"><td class="n">${i + 1}</td><td>${dot(id)}<button class="lnk" data-kto="${id}">${name(id)}</button></td><td class="n">${H.pts[id]}</td><td class="n">${usd(now(id), 0)}</td><td class="n ${cls(gain(id))}">${V ? pct(gain(id), 2) : '–'}</td></tr>`).join('')}<tr class="dim"><td class="n"></td><td>${dot('btc')}${name('btc')}</td><td class="n">–</td><td class="n">${usd(now('btc'), 0)}</td><td class="n ${cls(gain('btc'))}">${V ? pct(gain('btc'), 2) : '–'}</td></tr></tbody></table></div><p class="note">W każdym z siedmiu testów pierwsze miejsce daje 8 punktów, a ostatnie 1. Zasady ustaliłam przed obejrzeniem wyników.</p>`);
    put('#ktesty', `<h2>Wyniki testów</h2><p class="note">Sharpe, czyli zysk w stosunku do wahań. Im mocniejszy kolor pola, tym wyższe miejsce w tym teście.</p><div class="scroll"><table class="table kmat"><thead><tr><th>Strategia</th>${TESTS.map(([, n], i) => `<th class="n" title="${n}">${SHORT[i]}</th>`).join('')}</tr></thead><tbody>${H.rank.map(id => `<tr><td>${dot(id)}${name(id)}</td>${TESTS.map(([k]) => cell(id, k)).join('')}</tr>`).join('')}</tbody></table></div>`);
    put('#ktestopis', `<h2>Co sprawdzał każdy test</h2><dl class="why2">${TESTS.map(([k, n, d]) => { const I = H.info[k]; return `<dt>${n}</dt><dd>${d}. <span class="dim">${date(I.from * D, { month: 'short', year: 'numeric' })} – ${date((I.from + I.days - 1) * D, { month: 'short', year: 'numeric' })}, w grze średnio ${I.coins} monet.</span></dd>`; }).join('')}</dl><p class="note">Koszty rosną, gdy moneta ma mały obrót. Stawki są tak dobrane, żeby każda strategia wahała się w teście klasycznym tyle samo co „Zespół + pół Kompasu”, czyli gra, którą główne konto miało przed konkursem. Dzięki temu wygrywa lepsza, a nie odważniejsza. Na koncie Kwartet gra stawką 2, trochę niższą niż w konkursie.</p><p class="note">Większość strategii powstała na tych samych latach, więc wyniki z historii są zawyżone. Na żywo trzeba liczyć na dużo mniej. To nie obietnica zysku.</p>`);
  }
  const MON = Array.from({ length: 12 }, (_, i) => i);
  function detail(id) {
    const B = book(id), V = live(), A = B.all, last = V?.pos[id] || [], line = (n, s, m) => `<td>${n}</td><td class="n ${cls(s.ret)}">${pc(s.ret)}</td><td class="n">${num(s.sharpe, 2)}</td><td class="n neg">${num(s.dd * 100, 0)}%</td><td class="n neg">${pct(s.worst, 1)}</td><td class="n ${cls(m[0])}">${pct(m[0], 0)}</td><td class="n ${cls(m[1])}">${pct(m[1], 0)}</td>`, ends = L => { const x = L.filter(v => v != null); return [Math.max(...x), Math.min(...x)]; };
    return `<p class="note">${WHO[id][1]}</p><dl class="rows kdl">${row('Z 10 000 $ zrobiło się', usd(now(id), 2))}${row('Średnio na rok w teście', pct(H.tests.klasyk[id].year, 0), cls(H.tests.klasyk[id].year))}${row('Miesiące na plusie', num(B.good * 100, 0) + '%')}${row('Najdłużej poniżej szczytu', `${num(A.long, 0)} dni`)}${row('Szansa, że to nie fart', Math.round(H.conf[id] * 100) + '%')}${row('Stawka', num(H.stake[id], 2))}</dl>
      <h3>Rok po roku</h3><div class="scroll"><table class="table"><thead><tr><th>Rok</th><th class="n">Wynik</th><th class="n">Sharpe</th><th class="n">Spadek</th><th class="n">Zły dzień</th><th class="n">Najlepszy miesiąc</th><th class="n">Najgorszy miesiąc</th></tr></thead><tbody>${B.years.map(([y, s, m]) => `<tr>${line(y, s, ends(m))}</tr>`).join('')}<tr class="sumrow">${line('Całość', A, [B.best, B.bad])}</tr></tbody></table></div>
      <h3>Miesiąc po miesiącu</h3><div class="scroll"><table class="table kmies"><thead><tr><th>Rok</th>${MON.map(m => `<th class="n">${date(Date.UTC(2026, m, 5), { month: 'short' })}</th>`).join('')}</tr></thead><tbody>${B.years.map(([y, , m]) => `<tr><td>${y}</td>${m.map(x => x == null ? '<td class="n dim">–</td>' : `<td class="n ${x > 0 ? 'g' : 'l'}" style="--p:${Math.min(60, Math.abs(x) * 260).toFixed(0)}%">${num(x * 100, 0)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Wyniki miesięcy w procentach.</p>
      <h3>Wszystkie testy</h3><div class="scroll"><table class="table"><thead><tr><th>Test</th><th class="n">Miejsce</th><th class="n">Rocznie</th><th class="n">Spadek</th><th class="n">Zły dzień</th><th class="n">Sharpe</th></tr></thead><tbody>${TESTS.map(([k, n]) => { const T = H.tests[k][id]; return `<tr><td>${n}</td><td class="n">${T.place}</td><td class="n ${cls(T.year)}">${pc(T.year)}</td><td class="n neg">${num(T.dd * 100, 0)}%</td><td class="n neg">${pct(T.day, 1)}</td><td class="n">${num(T.sharpe, 2)}</td></tr>`; }).join('')}</tbody></table></div>
      <h3>Co trzyma teraz</h3>${last.length ? `<ul class="kpoz">${last.map(([s, x]) => `<li><span class="${x > 0 ? 'pos' : 'neg'}">${x > 0 ? '▲' : '▼'}</span> ${esc(coin(s))} <b class="num">${num(Math.abs(x) * 100, 1)}%</b></li>`).join('')}</ul><p class="note">Udział pozycji w koncie. ▲ gra na wzrost, ▼ na spadek.</p>` : '<p class="empty">Teraz nic nie trzyma.</p>'}`;
  }
  function list() {
    put('#kkarty', `<h2>Każda strategia dokładnie</h2><p class="note">Kliknij nazwę, żeby rozwinąć jej tabele.</p>` + H.rank.map((id, i) => `<div class="kkarta ${ui.open === id ? 'open' : ''}" id="kk-${id}"><button class="kglowa" data-kto="${id}" aria-expanded="${ui.open === id}"><span class="num">${i + 1}</span>${dot(id)}<b>${name(id)}</b><span class="num kile">${usd(now(id), 0)}</span><span class="num ${cls(gain(id))}">${live() ? pct(gain(id), 2) : ''}</span></button>${ui.open === id ? `<div class="kcialo">${detail(id)}</div>` : ''}</div>`).join(''));
  }
  function draw(force) {
    if (S.view !== 'konkurs' && S.view !== 'nowy') return; const V = S.kompas?.konkurs; if (!H || V && V.at !== H.at) { load(V?.at); if (!H) { if (S.view === 'konkurs') put('#kwykres', '<p class="empty">Wczytuje 5 lat historii.</p>'); return; } } if (S.view !== 'konkurs') return;
    if (ui.open === null) ui.open = H.rank[0]; legend(); side(); list(); put('#kstart', `Każda strategia zaczęła z 10 000 $ dnia ${date(H.from * D)}. Do ${date((H.from + H.days - 1) * D)} liczy się historia, a dalej ${live() ? 'bot liczy je na żywo, co 4 godziny i po bieżących cenach' : 'ruszy liczenie na żywo'}.`);
    const s = [ui.range, [...ui.off], ui.open, ui.hot, $('#kwykres').clientWidth, !!live(), S.kompas?.konkurs?.pts.length].join(); if (force || s !== sig || Date.now() - drawn > 60_000) { sig = s; drawn = Date.now(); chart(); }
  }
  // Odczyt wykresu myszą albo palcem: pionowa kreska i wartości wszystkich strategii w wybranym dniu
  const tip = $('#kdymek'), hair = $('#kkreska'), hide = () => { tip.hidden = hair.hidden = true; };
  const point = e => {
    const box = e.target.closest?.('#kwykres'); if (!box || !box.dataset.geo || !pts?.length) { if (!e.target.closest?.('#kpole')) hide(); return; } const [l, r, t0, t1, W, Hh, t, b] = JSON.parse(box.dataset.geo), q = box.getBoundingClientRect(), x = Math.min(W - r, Math.max(l, e.clientX - q.left)), v = t0 + (x - l) / (W - l - r) * (t1 - t0), p = pts.reduce((a, c) => Math.abs(c[0] - v) < Math.abs(a[0] - v) ? c : a), px = l + (p[0] - t0) / (t1 - t0) * (W - l - r);
    hair.hidden = tip.hidden = false; hair.style.cssText = `left:${px}px;top:${t}px;height:${Hh - t - b}px`; put('#kdymek', `<b>${ui.range === 'live' ? `${date(p[0], { day: 'numeric', month: 'short' })}, ${hhmm(p[0]).slice(0, 5)}` : date(p[0])}</b>${[...IDS, 'btc'].map((id, i) => [id, p[i + 1]]).filter(z => show(z[0])).sort((a, c) => c[1] - a[1]).map(([id, z]) => `<p>${dot(id)}<span>${name(id)}</span><span class="num">${val(z)}</span></p>`).join('')}`);
    const w = tip.offsetWidth; tip.style.left = (px + 14 + w > W ? Math.max(0, px - 14 - w) : px + 14) + 'px'; tip.style.top = Math.min(Hh - tip.offsetHeight - 4, Math.max(4, e.clientY - q.top - 40)) + 'px';
  };
  document.addEventListener('pointermove', point); document.addEventListener('pointerdown', point);
  document.addEventListener('click', e => {
    const z = e.target.closest?.('[data-kzakres]'), s = e.target.closest?.('[data-kserie]'), k = e.target.closest?.('[data-kto]'); if (z) { ui.range = z.dataset.kzakres; hide(); draw(true); }
    else if (s) { const id = s.dataset.kserie; ui.off.has(id) ? ui.off.delete(id) : ui.off.add(id); draw(true); }
    else if (k && S.view === 'konkurs') { const id = k.dataset.kto, card = !!k.closest('#kkarty'); ui.open = ui.open === id && card ? '' : id; draw(true); if (!card) $('#kk-' + id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  });
  document.addEventListener('pointerover', e => { const s = e.target.closest?.('[data-kserie],#kwynik [data-kto]'), id = s ? s.dataset.kserie || s.dataset.kto : null; if (id !== ui.hot && S.view === 'konkurs' && H) { ui.hot = id; draw(true); } });
  addEventListener('resize', () => { if (S.view === 'konkurs' && H) draw(true); });
  return { draw, ids: IDS, dot, name, ready: () => !!H, place: id => H ? H.rank.indexOf(id) + 1 : 0, points: id => H?.pts[id], best: () => H?.rank[0], detail: id => H ? detail(id) : '', now: id => now(id), gain, about: id => WHO[id][1], bookOf: id => WHO[id][2] };
}
