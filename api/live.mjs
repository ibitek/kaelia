// Ekran Kaelia Investments na żywo. GET oddaje paczkę ekranu, POST przyjmuje ją wyłącznie od bota.
// Bot podpisuje każdą wiadomość kluczem, który nie opuszcza jego komputera; tu jest tylko klucz publiczny, więc w repo nie ma sekretu.
// Od oglądających do bota wraca słowo, czy ktoś teraz patrzy, i same teksty pytań do przewodnika (api/ask). Żadnych poleceń ta funkcja nie zna.
import crypto from 'node:crypto';

export const KINDS = ['fast', 'mid', 'full', 'more'], MAX = 4_000_000, FRESH = 2 * 60_000;
const PUBLIC = 'MCowBQYDK2VwAyEAV1YspeIeqTYPb6LZDuHeyTXpkGSYdQ5n/dshRdFzhNs=', SEEN = 'kaelia-invest:seen';
export const name = k => 'kaelia-invest:' + k, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, KEEP = 600;
const mem = {}, seen = { at: 0, wrote: 0, asked: 0, last: false }; // pamięć jednej maszyny; baza łączy je wszystkie

export function check(body, now = Date.now(), key = PUBLIC) {
  const { d, s } = body || {}; if (typeof d !== 'string' || typeof s !== 'string' || d.length > MAX) return null;
  let ok = false; try { ok = crypto.verify(null, Buffer.from(d), crypto.createPublicKey({ key: Buffer.from(key, 'base64'), format: 'der', type: 'spki' }), Buffer.from(s, 'base64')); } catch { return null; }
  if (!ok) return null; let o; try { o = JSON.parse(d); } catch { return null; }
  return o?.v === 2 && (o.k === 'ping' || (KINDS.includes(o.k) || o.k === 'answer' && UUID.test(o.id)) && typeof o.z === 'string') && Number.isFinite(o.t) && Math.abs(now - o.t) < FRESH ? o : null;
}

export async function redis(...command) {
  const E = process.env, url = E.UPSTASH_REDIS_REST_URL || E.KV_REST_API_URL, token = E.UPSTASH_REDIS_REST_TOKEN || E.KV_REST_API_TOKEN; if (!url || !token) throw new Error('storage');
  const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(command), signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('storage'); return (await r.json()).result;
}

async function watching(now) {
  if (now - seen.at < 25_000) return true; if (now - seen.asked < 10_000) return seen.last;
  seen.asked = now; return seen.last = !!await redis('GET', SEEN);
}

// Pytania gości, najstarsze najpierw. Kłopot ze skrzynką nie może zatrzymać obrazu.
async function asked(now) { try { return (await redis('RPOP', name('asks'), 4) || []).map(x => JSON.parse(x)).filter(q => now - q.t < 90_000); } catch { return []; } }

async function load(k, v, now) {
  const m = mem[k]; if (m && (k === 'fast' ? now - m.got < 1500 : v && m.t >= v)) return m;
  const s = await redis('GET', name(k)); if (!s) return m || null; const i = s.indexOf('|'), t = +s.slice(0, i);
  if (m && m.t > t) return m; return mem[k] = { t, got: now, z: Buffer.from(s.slice(i + 1), 'base64') };
}

export default async function handler(req, res) {
  const send = (code, o) => { res.statusCode = code; res.setHeader('cache-control', 'no-store'); res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); }, now = Date.now();
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams, k = q.get('k'), v = +q.get('v') || 0; if (!KINDS.includes(k)) return send(404, { error: 'nie ma takiej paczki' });
      if (k === 'fast') { seen.at = now; if (now - seen.wrote > 15_000) { seen.wrote = now; await redis('SET', SEEN, 1, 'EX', 40); } }
      const m = await load(k, v, now); if (!m) return send(404, { error: 'brak danych' });
      res.statusCode = 200; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('content-encoding', 'gzip');
      res.setHeader('cache-control', k === 'fast' ? 'public, max-age=0, s-maxage=1' : v && m.t === v ? 'public, max-age=300, s-maxage=600' : 'no-store'); return res.end(m.z);
    }
    if (req.method !== 'POST') return send(405, { error: 'tylko odczyt' });
    let body; try { body = req.body; } catch { body = null; } const o = check(body); if (!o) return send(403, { error: 'zly podpis' });
    if (o.k === 'answer') { await redis('SET', name('answer:' + o.id), o.z, 'EX', KEEP); return send(200, { ok: true, watch: await watching(now) }); }
    if (o.k !== 'ping') { if (!(mem[o.k]?.t > o.t)) mem[o.k] = { t: o.t, got: now, z: Buffer.from(o.z, 'base64') }; await redis('SET', name(o.k), o.t + '|' + o.z); }
    return send(200, { ok: true, watch: await watching(now), ...(o.q === 1 && { asks: await asked(now) }) });
  } catch { return send(503, { error: 'magazyn danych nie odpowiada' }); }
}
