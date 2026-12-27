import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import handler, { check } from '../../api/live.mjs'

const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519'), pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
const sign = o => { const d = JSON.stringify(o); return { d, s: crypto.sign(null, Buffer.from(d), privateKey).toString('base64') } }
const call = async req => { const h = {}; let out; const res = { setHeader: (k, v) => { h[k] = v }, end: x => { out = x } }; await handler(req, res); return { code: res.statusCode, h, out } }

test('only a fresh message signed by the bot is accepted', () => {
  const now = 1e12, ok = sign({ v: 2, k: 'ping', t: now })
  assert.ok(check(ok, now, pub)); assert.equal(check(ok, now), null); assert.equal(check(ok, now + 3 * 60_000, pub), null)
  assert.equal(check({ ...ok, d: ok.d.replace('ping', 'full') }, now, pub), null); assert.equal(check(sign({ v: 2, k: 'cmd', t: now, z: 'x' }), now, pub), null); assert.equal(check(null, now, pub), null)
})
test('visitors cannot write or send commands', async () => {
  assert.equal((await call({ method: 'POST', url: '/api/live', body: { cmd: 'reset' } })).code, 403)
  assert.equal((await call({ method: 'POST', url: '/api/live', body: sign({ v: 2, k: 'ping', t: Date.now() }) })).code, 403)
  assert.equal((await call({ method: 'DELETE', url: '/api/live' })).code, 405); assert.equal((await call({ method: 'GET', url: '/api/live?k=seen' })).code, 404)
})
