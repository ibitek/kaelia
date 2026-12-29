import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { question, visitor, RULES } from '../../api/ask.mjs'
import { check, name } from '../../api/live.mjs'
import crypto from 'node:crypto'

// A tiny in-memory stand-in for the database, so the limits are tested without a network
const db = new Map(), keys = () => [...db.keys()].join(' ')
globalThis.fetch = async (_, o) => {
  const [c, k, v] = JSON.parse(o.body); let r = null
  if (c === 'INCR') { r = (db.get(k) || 0) + 1; db.set(k, r) } else if (c === 'LLEN') r = (db.get(k) || []).length
  else if (c === 'LPUSH') { db.set(k, [v, ...(db.get(k) || [])]); r = 1 } else if (c === 'GET') r = db.get(k) ?? null; else if (c === 'EXPIRE') r = 1
  return new Response(JSON.stringify({ result: r }))
}
process.env.KV_REST_API_URL = 'http://db'; process.env.KV_REST_API_TOKEN = 'secret'
const T = 'a'.repeat(32), H = (ip = '1.2.3.4') => ({ origin: 'https://usekaelia.xyz', host: 'usekaelia.xyz', 'content-type': 'application/json', 'x-real-ip': ip })
const call = async req => { const h = {}; let out; const res = { setHeader: (k, v) => { h[k] = v }, end: x => { out = x } }; await handler({ headers: H(), url: '/api/ask', ...req }, res); return { code: res.statusCode, h, o: h['content-encoding'] ? out : JSON.parse(out) } }
const ask = (text, ip) => call({ method: 'POST', headers: H(ip), body: { text, thread: T } })

test('only short plain text is accepted', () => {
  assert.deepEqual(question({ text: '  why\u0000 ETH?\u202e\n', thread: T, cmd: 'reset' }), { text: 'why ETH?', thread: T })
  for (const b of [null, {}, { text: 'x', thread: T }, { text: 'why?', thread: 'x' }, { text: { a: 1 }, thread: T }, { text: 'a'.repeat(RULES.max + 1), thread: T }]) assert.equal(question(b), null)
})
test('a question waits in the box and carries nothing but text', async () => {
  db.clear(); const r = await ask('Why ETH?'); assert.equal(r.code, 200); const q = JSON.parse(db.get(name('asks'))[0]); assert.deepEqual(Object.keys(q).sort(), ['id', 't', 'text', 'thread']); assert.equal(q.id, r.o.id)
  assert.deepEqual((await call({ method: 'GET', url: '/api/ask?id=' + r.o.id })).o, { wait: true }); db.set(name('answer:' + r.o.id), Buffer.from('z').toString('base64')); assert.equal((await call({ method: 'GET', url: '/api/ask?id=' + r.o.id })).h['content-encoding'], 'gzip')
  assert.equal((await call({ method: 'GET', url: '/api/ask?id=*' })).code, 404); assert.ok(!keys().includes('1.2.3.4'), 'the address itself is never stored')
})
test('limits: per person in a short time, per day, per queue and for everyone', async () => {
  db.clear(); for (let i = 0; i < RULES.burst; i++) assert.equal((await ask('Why ETH?')).code, 200); assert.equal((await ask('Why ETH?')).o.error, 'szybko'); assert.equal((await ask('Why ETH?', '5.6.7.8')).code, 200)
  while ((db.get(name('asks')) || []).length < RULES.queue) db.get(name('asks')).push('x'); assert.equal((await ask('Why ETH?', '9.9.9.9')).o.error, 'kolejka')
  db.clear(); const day = new Date().toISOString().slice(0, 10); db.set(name(`ask:${visitor('1.2.3.4', day, 'secret')}:${day}`), RULES.day); assert.equal((await ask('Why ETH?')).o.error, 'dzien'); db.set(name('ask:all:' + day), RULES.all); assert.equal((await ask('Why ETH?', '5.6.7.8')).o.error, 'dzien')
  assert.equal(visitor('2a00:1:2:3:aaaa::1', day, 's'), visitor('2a00:1:2:3:bbbb::2', day, 's')); assert.notEqual(visitor('1.2.3.4', day, 's'), visitor('1.2.3.4', '2027-01-01', 's'))
})
test('other sites, other methods and unsigned answers are refused', async () => {
  assert.equal((await call({ method: 'POST', headers: { ...H(), origin: 'https://evil.example' }, body: { text: 'Why?', thread: T } })).code, 403); assert.equal((await call({ method: 'POST', headers: { ...H(), 'content-type': 'text/plain' }, body: { text: 'Why?', thread: T } })).code, 403); assert.equal((await call({ method: 'DELETE' })).code, 405)
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519'), pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), sign = o => { const d = JSON.stringify(o); return { d, s: crypto.sign(null, Buffer.from(d), privateKey).toString('base64') } }, now = 1e12, id = crypto.randomUUID()
  assert.ok(check(sign({ v: 2, k: 'answer', id, t: now, z: 'x' }), now, pub)); assert.equal(check(sign({ v: 2, k: 'answer', id: '../seen', t: now, z: 'x' }), now, pub), null); assert.equal(check(sign({ v: 2, k: 'answer', id, t: now, z: 'x' }), now), null, 'a stranger’s key is not the bot’s key')
})
