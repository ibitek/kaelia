import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.location = new URL('https://usekaelia.xyz/login')
const pushed = []
globalThis.history = { pushState: (a, b, to) => pushed.push(to), replaceState() {} }
globalThis.requestAnimationFrame = () => {}
globalThis.dispatchEvent = () => {}
const { onLink, isSeparate, isStale } = await import('./site/router.js')
const click = href => { let stopped = false; onLink({ button: 0, target: { closest: () => ({ href, target: '', hasAttribute: () => false }) }, preventDefault() { stopped = true } }); return stopped }

test('the logo and the live screen always load the real page', () => {
  assert.equal(click('/'), false); assert.equal(click('/#score'), false); assert.equal(click('/live'), false); assert.equal(click('/app'), false)
  assert.ok(isSeparate('/') && !isSeparate('/login'))
})
test('links between subpages stay in place, but a tab left open loads them afresh', t => {
  assert.equal(click('/pricing'), true); assert.deepEqual(pushed, ['/pricing'])
  assert.equal(isStale(60_000), false); assert.equal(isStale(31 * 60_000), true)
  t.mock.method(performance, 'now', () => 40 * 60_000); assert.equal(click('/support'), false)
})
