import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import type { Screen } from './roles'

export interface Route { screen: Screen | 'profile'; params: URLSearchParams }
const SCREENS = ['today', 'sell', 'quotes', 'inventory', 'customers', 'reports', 'settings', 'profile']
function parse(hash: string): Route {
  const [p, q = ''] = hash.replace(/^#\/?/, '').split('?')
  const screen = (SCREENS.includes(p) ? p : 'today') as Route['screen']
  return { screen, params: new URLSearchParams(q) }
}
let current = parse(location.hash)
const subs = new Set<() => void>()
const set = (r: Route) => { current = r; subs.forEach(f => f()) }
addEventListener('hashchange', () => set(parse(location.hash)))

/** navigate with a View Transition cross-fade where the browser supports it (reduced motion: instant).
 *  The address changes at once; only the newest navigation may apply its route, so overlapping transitions can't go backwards. */
let latest = 0
export function navigate(to: string, opts: { replace?: boolean; instant?: boolean } = {}) {
  const hash = '#/' + to.replace(/^[#/]+/, ''), id = ++latest, r = parse(hash)
  try { history[opts.replace ? 'replaceState' : 'pushState'](null, '', hash) } catch { /* sandboxed frames may refuse history changes; the in-app route still updates */ }
  const apply = () => { if (id === latest) flushSync(() => set(r)) }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => unknown }).startViewTransition
  if (vt && !reduce && !opts.instant) {
    const t = vt.call(document, apply) as { ready?: Promise<void>; finished?: Promise<void>; updateCallbackDone?: Promise<void> } | undefined
    // a second navigation during a transition skips the first one; that is expected, not an error
    t?.ready?.catch(() => {}); t?.finished?.catch(() => {}); t?.updateCallbackDone?.catch(() => {})
  } else if (id === latest) set(r)
}
export const useRoute = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => current)
