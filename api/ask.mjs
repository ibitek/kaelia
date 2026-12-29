// Pytania gości do przewodnika Kaelii. POST zostawia pytanie w skrzynce, GET ?id= oddaje odpowiedź temu, kto zna jej numer.
// Skrzynka przyjmuje sam tekst. Bot zabiera go podpisanym zapytaniem (api/live) i oddaje przewodnikowi, który umie tylko czytać dane i rysować wykresy.
import crypto from 'node:crypto';
import { redis, name, UUID } from './live.mjs';

export const RULES = { min: 2, max: 400, burst: 3, minutes: 2, day: 15, all: 200, queue: 6, wait: 90 };
const THREAD = /^[0-9a-f]{32}$/;

// Tekst bez znaków sterujących i niewidocznych. Za krótki, za długi albo nie tekst: odpada.
export function question(body) {
  const { text, thread } = body || {}; if (typeof text !== 'string' || typeof thread !== 'string' || !THREAD.test(thread) || text.length > 4 * RULES.max) return null;
  const t = text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim(); return t.length >= RULES.min && t.length <= RULES.max ? { text: t, thread } : null;
}
// Adresu nie zapisujemy: zostaje jednodniowy skrót, którego bez hasła bazy nie da się odwrócić. Domowe IPv6 liczy się po pierwszej połowie.
export function visitor(ip, day, salt) { const a = String(ip || '?').trim().toLowerCase(), net = a.includes(':') && !a.includes('.') ? a.split(':').slice(0, 4).join(':') : a; return crypto.createHmac('sha256', salt).update(day + '|' + net).digest('hex').slice(0, 24); }
const same = req => { try { return new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch { return false; } };
const count = async (key, seconds) => { const n = await redis('INCR', key); if (n === 1) await redis('EXPIRE', key, seconds); return n; };

export default async function handler(req, res) {
  const send = (code, o) => { res.statusCode = code; res.setHeader('cache-control', 'no-store'); res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); }, now = Date.now();
  try {
    if (req.method === 'GET') {
      const id = new URL(req.url, 'http://x').searchParams.get('id') || ''; if (!UUID.test(id)) return send(404, { error: 'nie ma takiego pytania' });
      const z = await redis('GET', name('answer:' + id)); if (!z) return send(200, { wait: true });
      res.statusCode = 200; res.setHeader('cache-control', 'no-store'); res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('content-encoding', 'gzip'); return res.end(Buffer.from(z, 'base64'));
    }
    if (req.method !== 'POST') return send(405, { error: 'tylko pytania' });
    if (!same(req) || !/^application\/json/.test(req.headers['content-type'] || '')) return send(403, { error: 'zrodlo' });
    let body; try { body = req.body; } catch { body = null; } const q = question(body); if (!q) return send(400, { error: 'tekst' });
    const day = new Date(now).toISOString().slice(0, 10), E = process.env, who = visitor(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0], day, E.UPSTASH_REDIS_REST_TOKEN || E.KV_REST_API_TOKEN || '');
    if (await count(name(`ask:${who}:${Math.floor(now / 60_000 / RULES.minutes)}`), RULES.minutes * 60) > RULES.burst) return send(429, { error: 'szybko' });
    if (await redis('LLEN', name('asks')) >= RULES.queue) return send(429, { error: 'kolejka' });
    if (await count(name(`ask:${who}:${day}`), 90_000) > RULES.day || await count(name('ask:all:' + day), 90_000) > RULES.all) return send(429, { error: 'dzien' });
    const id = crypto.randomUUID(); await redis('LPUSH', name('asks'), JSON.stringify({ id, t: now, ...q })); await redis('EXPIRE', name('asks'), RULES.wait); return send(200, { id });
  } catch { return send(503, { error: 'magazyn' }); }
}
