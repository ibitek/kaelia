// Profesjonalny motyw pulpitu: zamiast mapy z robotami duży wykres kapitału, wskaźniki ryzyka i zwykłe tabele
export function mount({ $, S, put, row, num, usd, susd, pct, px, big, cls, side, coin, theme }) {
  const home = $('#eqchart').parentElement, legend = home.querySelector('.legend');
  $('#prodesk').innerHTML = '<section class="panel" id="proeq"><h2>Kapitał na tle bitcoina</h2></section><section class="panel"><h2>Ryzyko</h2><dl class="prokpi" id="prokpi"></dl></section><section class="panel"><h2>Otwarte pozycje</h2><div class="scroll"><table id="propos" class="table"></table></div></section><section class="panel"><h2>Rynki</h2><div class="scroll"><table id="promk" class="table"></table></div></section>';
  // jeden wykres na oba miejsca, więc nic nie liczy się dwa razy
  function move() { const to = theme() === 'pro' ? $('#proeq') : home; if ($('#eqchart').parentElement !== to) to.append(legend, $('#eqchart')); }
  function draw() {
    if (theme() !== 'pro' || S.view !== 'roj' || !S.st?.ready) return; const s = S.st, F = s.fund, T = S.kompas?.test, P = s.pos.filter(p => p.fund).sort((a, b) => b.fund - a.fund), dd = F.eq / Math.max(F.peak, F.eq) - 1;
    put('#prokpi', row('Ekspozycja brutto', num(100 * F.gross / F.eq, 1) + '%') + row('Ekspozycja netto', pct((F.long - F.short) / F.eq)) + row('Od szczytu', num(dd * 100, 2) + '%', cls(dd)) + row('Koszty do obrotu', num(1e4 * (F.fees + F.slip) / Math.max(1, F.vol), 1) + ' bps') + (T ? row('Sharpe w teście', num(T.sharpe, 2)) + row('Największy spadek w teście', num(-T.dd * 100, 1) + '%') : ''));
    put('#propos', `<thead><tr><th>Rynek</th><th>Strona</th><th class="n">Wartość</th><th class="n">Udział</th><th class="n">Wejście</th><th class="n">Cena</th><th class="n">Zmiana</th><th class="n">Wynik</th></tr></thead><tbody>${P.map(p => { const m = p.dir * (p.now / p.px - 1); return `<tr><td><button class="lnk ink" data-pos="${p.key}">${coin(p.sym)}</button></td><td>${p.para ? '⇄ Para' : side(p.dir)}</td><td class="n">${usd(p.fund, 0)}</td><td class="n">${num(100 * p.fund / F.eq, 1)}%</td><td class="n">${px(p.px)}</td><td class="n">${px(p.now)}</td><td class="n ${cls(m)}">${pct(m, 2)}</td><td class="n ${cls(p.pnl)}">${susd(p.pnl)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="w">Fundusz jest teraz w gotówce.</td></tr>'}</tbody>`);
    const q = S.p || {}; put('#promk', `<thead><tr><th>Rynek</th><th class="n">Cena</th><th class="n">Doba</th><th class="n">Obrót 24 h</th></tr></thead><tbody>${S.meta.markets.map(m => { const [p, ch, v] = q[m.sym] || []; return p ? `<tr><td><button class="lnk ink" data-open="${m.sym}">${m.name}</button></td><td class="n">${px(p)}</td><td class="n ${cls(ch)}">${pct(ch)}</td><td class="n">${big(v)} $</td></tr>` : ''; }).join('')}</tbody>`);
  }
  addEventListener('motyw', () => { move(); draw(); }); move();
  return { draw };
}
