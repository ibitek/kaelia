// Ekran autopilota: pętla uczenia, kto dostaje pieniądze, dzisiejszy rachunek i wnioski
import { DAY } from './i18n.js';
export function mount({ $, S, put, row, num, usd, susd, cls, esc, hhmm, dd, cmd }) {
  const share = m => m === 1 ? '<span class="tag on">pełna stawka</span>' : m > 0 ? '<span class="tag half">pół stawki</span>' : '<span class="tag">na sucho</span>';
  function goal() {
    const G = S.pilot?.goal, eq = S.st?.fund?.eq; if (S.view !== 'roj' || !G || !eq) return; const left = G.to - eq, w = Math.max(0, Math.min(100, 100 * (eq - G.from) / (G.to - G.from)));
    put('#goal', `<div class="top2"><span>Cel ${usd(G.to, 0)}</span><b class="num">${left > 0 ? 'brakuje ' + usd(left) : 'osiągnięty'}</b></div><div class="bar2" title="Postęp od ${usd(G.from, 0)}"><i style="width:${w.toFixed(1)}%"></i></div>`);
  }
  let win = null;
  function reason(P) {
    const W = P.why || []; if (!W.length) return; const w = W.find(x => x.k === win) || W[0], top = Math.max(0.01, ...w.rows.map(r => Math.abs(r.d)));
    put('#pwhy', `<div class="head"><h2>Dlaczego konto się zmienia</h2><div class="seg" role="group" aria-label="Okres">${W.map(x => `<button data-win="${x.k}" class="${x.k === w.k ? 'on' : ''}">${esc(x.label)}</button>`).join('')}</div></div><p class="big num ${cls(w.d)}">${susd(w.d)}</p><p class="lead">${esc(w.text)}</p>
      <dl class="rows">${row('Gra na wzrosty', susd(w.long), cls(w.long))}${row('Gra na spadki', susd(w.short), cls(w.short))}${Math.abs(w.closed) >= 0.01 ? row('Pozycje zamknięte w tym czasie', susd(w.closed), cls(w.closed)) : ''}${w.k === 'otwarte' ? '' : row('W tym prowizje i funding', susd(w.fund - w.fees), cls(w.fund - w.fees))}</dl>
      <ul class="bars">${w.rows.map(r => `<li><button class="lnk" data-pos="${esc(r.key)}">${r.dir > 0 ? '▲' : '▼'} ${esc(r.name)}</button><span class="bar"><i class="${r.d < 0 ? 'd' : 'u'}" style="${r.d < 0 ? 'right' : 'left'}:50%;width:${(50 * Math.abs(r.d) / top).toFixed(1)}%"></i></span><b class="num ${cls(r.d)}">${susd(r.d)}</b></li>`).join('') || '<li class="empty">Nie ma teraz pozycji z pieniędzmi.</li>'}</ul>`);
  }
  function machine(P) {
    put('#pchecks', P.checks.map(c => `<li class="${c.ok ? 'ok' : 'no'}"><b>${esc(c.what)}</b><span>${esc(c.text)}</span></li>`).join(''));
    const day = t => new Date(t).toLocaleDateString(DAY, { day: 'numeric', month: 'long' });
    put('#pqueue', (P.next ? `<p class="note">Najbliższe zmiany układu: raty o ${hhmm(P.next.raty).slice(0, 5)}, pozostałe portfele o ${hhmm(P.next.day).slice(0, 5)}.</p>` : '') + `<ul class="queue">${P.queue.map(q => `<li><div><b>${esc(q.name)}</b><span class="num">${q.n} z ${q.need} dni</span></div><div class="bar2"><i style="width:${(100 * q.n / q.need).toFixed(0)}%"></i></div><small>${esc(q.text[0].toUpperCase() + q.text.slice(1))}${q.n ? `, ${q.sum > 0 ? '+' : '−'}${num(Math.abs(q.sum) * 100, 2)}%` : ''}${q.at ? `. Decyzja najwcześniej ${day(q.at)}` : ''}</small></li>`).join('')}</ul>`);
  }
  function alarm(A) {
    if (!A) return; const pr = x => num(x * 100, 1) + '%', c = A.cause, H = A.hist;
    put('#palarm', `<div class="head"><h2>Alarm strat</h2><span class="tag ${A.on ? 'bad' : 'on'}">${A.on ? 'włączony' : 'spokój'}</span></div>${c ? `<p class="lead">${esc(A.text)}</p><dl class="rows">${row('Gra na wzrosty', susd(c.long), cls(c.long))}${row('Gra na spadki', susd(c.short), cls(c.short))}${row('Koszty', susd(-c.cost), cls(-c.cost))}${c.rows.map(r => row(`${r.dir > 0 ? '▲' : '▼'} ${esc(r.name)}`, susd(r.d), cls(r.d))).join('')}</dl>${A.rivals.length ? `<h3>Od szczytu na sucho</h3><dl class="rows">${A.rivals.map(r => row(esc(r.name), `${r.sum < 0 ? '−' : '+'}${pr(Math.abs(r.sum))}`, cls(r.sum))).join('')}</dl>` : ''}` : A.top ? `<dl class="rows">${row('Teraz pod szczytem', pr(A.dd))}${row('Alarm włączy się przy', usd(A.line, 0))}</dl><p class="note">Przy stracie ${num(A.limit * 100, 0)}% od szczytu program szuka przyczyny i zwołuje zespół AI. Stawek sam nie tnie.</p>` : ''}`);
    if (H) put('#palarmx', `<details><summary>Dlaczego nie tnie stawek</summary><p class="note">Co by się stało z kontem przez 5 lat przy różnych reakcjach na stratę 8%.</p><div class="scroll"><table class="table"><thead><tr><th>Reakcja</th><th class="n">Konto urosło</th><th class="n">Największy spadek</th></tr></thead><tbody>${H.react.map(r => `<tr><td class="w">${esc(r.name)}</td><td class="n">${num(r.x, 1)} raza</td><td class="n">${num(r.dd * 100, 0)}%</td></tr>`).join('')}</tbody></table></div></details>`);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-win]'); if (b) { win = b.dataset.win; draw(); } });
  function draw() {
    goal();
    const P = S.pilot; if (S.view !== 'autopilot' || !P) return; const l = P.loop, t = P.today, F = S.kuznia;
    const steps = [['Zbiera dane', num(l.markets, 0), 'rynków z żywą ceną'], ['Wymyśla', num(l.trials + (F?.n || 0), 0), 'sprawdzonych wariantów'], ['Egzaminuje', num(l.dry, 0), `strategii ćwiczy, ${num(l.gone, 0)} odpadło`], ['Gra', num(l.open, 0), 'pozycji z pieniędzmi'], ['Uczy się', num(l.bets, 0), 'ocenionych zakładów']];
    put('#ploop', steps.map(([a, n, b]) => `<li><b>${a}</b><span class="num">${n}</span><small>${b}</small></li>`).join(''));
    put('#prows', `<thead><tr><th>Dział</th><th>Decyzja</th><th class="n">W grze</th><th class="n">Wynik od startu</th><th class="n">Prowizje</th><th>Dlaczego</th></tr></thead><tbody>${P.rows.map(r => `<tr><td><b class="ink">${esc(r.name)}</b></td><td>${share(r.m)}</td><td class="n">${r.money ? usd(r.money, 0) : '<span class="dim">0 $</span>'}</td><td class="n ${cls(r.net)}">${r.net ? susd(r.net) : '<span class="dim">0 $</span>'}</td><td class="n">${usd(r.fees)}</td><td class="w">${esc(r.why)}</td></tr>`).join('')}</tbody>`);
    if (t) { const by = Object.entries(t.by).sort((a, b) => b[1] - a[1]), name = k => P.rows.find(r => r.k === k)?.name || k;
      put('#ptoday', `<h2>Dzisiaj <span class="dim">od ${hhmm(t.at).slice(0, 5)}</span></h2><p class="big num ${cls(t.net)}">${susd(t.net)}</p><dl class="rows">${row('Ruch cen', susd(t.move), cls(t.move))}${row('Prowizje', usd(t.fees))}${row('Funding', susd(t.funding), cls(t.funding))}${by.map(([k, x]) => row(esc(name(k)), susd(x), cls(x))).join('')}</dl><div class="bar2" title="Dzienny limit prowizji"><i style="width:${Math.min(100, 100 * t.fees / P.cap).toFixed(1)}%"></i></div><p class="note">${!P.on ? 'Autopilot jest wyłączony, więc limitu prowizji nie ma.' : P.full ? 'Limit prowizji wyczerpany. Do północy UTC nowe wejścia tylko na sucho.' : `Prowizje dziś: ${usd(t.fees)} z limitu ${usd(P.cap, 0)}. Po limicie nowe wejścia idą na sucho.`}</p><label class="sw"><span>Autopilot włączony</span><input type="checkbox" data-pilot ${P.on ? 'checked' : ''}></label>`); }
    reason(P); machine(P); alarm(P.alarm);
    put('#plearn', P.lessons.map(x => `<li><time>${dd(x.t)}, ${hhmm(x.t).slice(0, 5)}</time>${esc(x.text[0].toUpperCase() + x.text.slice(1))}</li>`).join('') || '<li class="empty">Pierwszy wniosek pojawi się, gdy któryś dział zbierze 12 zakładów albo skończy się dzień.</li>');
    put('#pdays', P.days.length ? `<thead><tr><th>Dzień</th><th class="n">Wynik</th><th class="n">Ruch cen</th><th class="n">Prowizje</th><th class="n">Konto</th></tr></thead><tbody>${P.days.map(d => `<tr><td>${dd(d.day * 864e5)}</td><td class="n ${cls(d.net)}">${susd(d.net)}</td><td class="n ${cls(d.move)}">${susd(d.move)}</td><td class="n">${usd(d.fees)}</td><td class="n">${usd(d.eq, 0)}</td></tr>`).join('')}</tbody>` : '<tbody><tr><td class="w">Pierwszy wiersz pojawi się o północy UTC.</td></tr></tbody>');
  }
  document.addEventListener('change', e => { if ('pilot' in e.target.dataset) cmd({ cmd: 'pilot', on: e.target.checked }, 'Zapisane'); });
  return { draw, events: { pilot: p => { S.pilot = p; draw(); } } };
}
