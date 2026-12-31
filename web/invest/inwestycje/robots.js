// Roboty: jasna obudowa, czarny wizjer, świecące oczy, słuchawki z pałąkiem i kolorowymi nausznikami. Ten sam wzór na płótnie i jako obrazek SVG.
export const EAR = { AI: '#a78bfa', LOWCA: '#5aa9f0', SZEF: '#eef1f6', SKALP: '#f08bc0', KOMPAS: '#e9c46a', GIELDA: '#7fd1c7', DOPLATY: '#b6d36a', ZMIANA: '#c98a5a', POPYT: '#e0787a', RATY: '#d9a441', WIATR: '#6fc3df', SKOK: '#e39a6f', STRAZ: '#9ccf8a', POLOWA: '#d6b25e', ROWNY: '#7fb8a4', PANIKA: '#b8a1e3', RAZEM: '#f2f0e6', RAZEM4: '#cfd8e6', RAZEM5: '#dfe6c8', RAZEM6: '#c9e0d4', RAZEM7: '#b4e6cf', SNAJPER: '#7db7f0', ARBITRAZ: '#8fdcc0', SWIEZY: '#8fd3a8', LAB: '#8fb4ff', krolowa: '#a78bfa', zwiad: '#8f9aab', meteorolog: '#5aa9f0', kartograf: '#35b89f', tropiciel: '#e9c46a', wynalazca: '#f08bc0', straznik: '#e5556b', dyzurny: '#7fd1c7', bot: '#f5924a' };
const TAU = Math.PI * 2, ORANGE = '#f5924a', GOLD = '#f7c64f', rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const CROWN = [[-0.62, -1.04], [-0.78, -1.7], [-0.36, -1.38], [0, -1.86], [0.36, -1.38], [0.78, -1.7], [0.62, -1.04]]; // stoi na pałąku
export const BAND = 'M-1.03-.2V-.5C-1.03-.95-.78-1.14-.36-1.14H.36C.78-1.14 1.03-.95 1.03-.5V-.2'; const band = globalThis.Path2D && new Path2D(BAND);
/** mood: 1 zarabia, -1 traci, 0 spokój; look: [-1..1, -1..1]; blink: 0..1 (1 = otwarte) */
export function robot(c, x, y, s, { ear = ORANGE, eye = '#eaf6ff', mood = 0, look = [0, 0], blink = 1, tilt = 0, ghost = false, crown = false } = {}) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  if (band) { c.globalAlpha = ghost ? 0.55 : 1; c.strokeStyle = ghost ? '#6b7584' : '#9aa3b1'; c.lineWidth = 0.13; c.lineCap = 'round'; c.stroke(band); c.globalAlpha = 1; }
  if (crown) { c.beginPath(); CROWN.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fillStyle = GOLD; c.fill(); c.fillStyle = '#fff4cf'; for (const i of [1, 3, 5]) { c.beginPath(); c.arc(CROWN[i][0], CROWN[i][1], 0.1, 0, TAU); c.fill(); } }
  c.globalAlpha = ghost ? 0.55 : 1; c.fillStyle = ear; for (const q of [-1.2, 0.86]) { rr(c, q, -0.36, 0.34, 0.76, 0.16); c.fill(); }
  rr(c, -0.98, -0.8, 1.96, 1.6, 0.66);
  if (ghost) { c.fillStyle = '#2a303a'; c.fill(); c.strokeStyle = '#8f9aab'; c.lineWidth = 0.1; c.stroke(); } else { const g = c.createLinearGradient(0, -0.8, 0, 0.8); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#eef1f6'); g.addColorStop(1, '#b9c1ce'); c.fillStyle = g; c.fill(); }
  rr(c, -0.73, -0.48, 1.46, 1, 0.42); c.fillStyle = '#07090c'; c.fill(); c.globalAlpha = 1;
  const lx = look[0] * 0.13, ly = 0.02 + look[1] * 0.1; c.fillStyle = c.strokeStyle = eye; c.lineCap = 'round'; c.lineWidth = 0.15;
  for (const q of [-0.31, 0.31]) {
    if (!ghost && s > 12) { c.globalAlpha = 0.16; c.beginPath(); c.arc(q + lx, ly, 0.27, 0, TAU); c.fill(); c.globalAlpha = 1; }
    if (mood > 0) { c.beginPath(); c.arc(q + lx, ly + 0.09, 0.15, Math.PI, TAU); c.stroke(); }
    else if (mood < 0) { c.beginPath(); c.moveTo(q + lx - 0.13, ly + 0.05); c.lineTo(q + lx + 0.13, ly + 0.05); c.stroke(); }
    else { const h = Math.max(0.05, 0.34 * blink); rr(c, q + lx - 0.095, ly - h / 2, 0.19, h, Math.min(0.095, h / 2)); c.fill(); }
  }
  c.restore();
}
/** Awatar do rozmów i list */
export function face(kind, size = 34) {
  const ear = EAR[kind] || ORANGE, q = kind === 'krolowa', id = 'g' + kind;
  return `<svg class="face" width="${size}" height="${size}" viewBox="${q ? '-1.45 -1.97 2.9 2.9' : '-1.35 -1.5 2.7 2.7'}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#eef1f6"/><stop offset="1" stop-color="#b9c1ce"/></linearGradient></defs><path d="${BAND}" fill="none" stroke="#9aa3b1" stroke-width=".13" stroke-linecap="round"/>${q ? `<path d="M${CROWN.map(p => p.join(' ')).join('L')}Z" fill="${GOLD}"/>` : ''}<g fill="${ear}"><rect x="-1.2" y="-.36" width=".34" height=".76" rx=".16"/><rect x=".86" y="-.36" width=".34" height=".76" rx=".16"/></g><rect x="-.98" y="-.8" width="1.96" height="1.6" rx=".66" fill="url(#${id})"/><rect x="-.73" y="-.48" width="1.46" height="1" rx=".42" fill="#07090c"/><g class="eyes" fill="#eaf6ff"><rect x="-.405" y="-.15" width=".19" height=".34" rx=".095"/><rect x=".215" y="-.15" width=".19" height=".34" rx=".095"/></g></svg>`;
}
/** Twarz Kaelii do czatu: ta sama królowa co na mapie */
export const kaelia = size => face('krolowa', size).replaceAll('gkrolowa', 'gk' + size);
