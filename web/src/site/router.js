import { useEffect, useState } from 'react'

// A tiny history router: links call go(), the back button fires popstate, App re-renders.
export function go(to, { replace = false } = {}) {
  if (to !== location.pathname + location.search + location.hash) {
    history[replace ? 'replaceState' : 'pushState'](null, '', to)
    dispatchEvent(new Event('kaelia-route'))
  }
  const hash = new URL(to, location.href).hash.slice(1)
  // Wait for the new page to render, then scroll to its anchor or to the top.
  requestAnimationFrame(() => { const target = hash && document.getElementById(hash); target ? target.scrollIntoView({ behavior: 'smooth' }) : !replace && scrollTo(0, 0) })
}

// The home page and the live screen are not part of this app, so they always need a full page load.
export const isSeparate = path => path === '/' || path === '/live'
// A tab left open keeps the code it was loaded with. After half an hour a link loads the page afresh, so nobody browses an outdated site.
const STALE = 30 * 60_000
export const isStale = (age = performance.now()) => age > STALE

export function usePath() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    // Going back or forward to a separate page only changes the address, so load it for real.
    const update = () => isSeparate(location.pathname) ? location.reload() : setPath(location.pathname)
    addEventListener('popstate', update); addEventListener('kaelia-route', update)
    return () => { removeEventListener('popstate', update); removeEventListener('kaelia-route', update) }
  }, [])
  return path
}

// Same-origin links navigate in place; modified clicks (new tab) keep browser behaviour.
export function onLink(event) {
  const link = event.target.closest?.('a[href]')
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const url = new URL(link.href, location.href)
  // The home page, the live screen and the workspace are separate pages: enter them with a full page load.
  if (url.origin !== location.origin || isSeparate(url.pathname) || isStale() || url.pathname === '/app' || url.pathname.startsWith('/app/') || link.target || link.hasAttribute('download') || url.pathname.startsWith('/api/')) return
  event.preventDefault()
  go(url.pathname + url.search + url.hash)
}
