// Publiczny podgląd Kaelia Investments. GET oddaje ostatni stan konta demo, POST przyjmuje go wyłącznie od bota.
// Bot podpisuje każdą wiadomość kluczem, który nie opuszcza jego komputera; tu jest tylko klucz publiczny, więc w repo nie ma sekretu.
// Ta funkcja nie zna żadnych poleceń dla bota: dane płyną tylko w jedną stronę.
import crypto from 'node:crypto';

export const KEY = 'kaelia-invest:stan', MAX = 60_000, FRESH = 5 * 60_000;
const PUBLIC = 'MCowBQYDK2VwAyEAV1YspeIeqTYPb6LZDuHeyTXpkGSYdQ5n/dshRdFzhNs=';

export function check(body, now = Date.now(), key = PUBLIC) {
  const { d, s } = body || {}; if (typeof d !== 'string' || typeof s !== 'string' || d.length > MAX) return null;
  let ok = false; try { ok = crypto.verify(null, Buffer.from(d), crypto.createPublicKey({ key: Buffer.from(key, 'base64'), format: 'der', type: 'spki' }), Buffer.from(s, 'base64')); } catch { return null; }
  if (!ok) return null; let o; try { o = JSON.parse(d); } catch { return null; }
  return o?.v === 1 && Number.isFinite(o.t) && Math.abs(now - o.t) < FRESH ? o : null;
}

async function redis(...command) {
  const E = process.env, url = E.UPSTASH_REDIS_REST_URL || E.KV_REST_API_URL, token = E.UPSTASH_REDIS_REST_TOKEN || E.KV_REST_API_TOKEN; if (!url || !token) throw new Error('storage');
  const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(command), signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('storage'); return (await r.json()).result;
}

export default async function handler(req, res) {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    if (req.method === 'GET') {
      const d = await redis('GET', KEY); res.setHeader('cache-control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=45'); res.statusCode = d ? 200 : 404; return res.end(d || '{"error":"brak danych"}');
    }
    res.setHeader('cache-control', 'no-store'); if (req.method !== 'POST') { res.statusCode = 405; return res.end('{"error":"tylko odczyt"}'); }
    let body; try { body = req.body; } catch { body = null; } if (!check(body)) { res.statusCode = 403; return res.end('{"error":"zly podpis"}'); }
    await redis('SET', KEY, body.d); return res.end('{"ok":true}');
  } catch { res.setHeader('cache-control', 'no-store'); res.statusCode = 503; return res.end('{"error":"magazyn danych nie odpowiada"}'); }
}
