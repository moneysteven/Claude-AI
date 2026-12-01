import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '../data'
import type { LiveEvent, Settings, StaffProfile } from './types'
import { perms } from './roles'
import { flushQueue, onQueueChange, queuedSales, type QueuedSale } from './offline'

type AuthState = 'loading' | 'signed-out' | 'waiting' | 'ready'
interface Toast { id: number; text: string; undo?: () => void; tone?: 'ok' | 'bad' }
interface Ctx {
  auth: AuthState; email: string | null; me: StaffProfile | null; settings: Settings | null; can: ReturnType<typeof perms>
  refreshMe(): Promise<void>; refreshSettings(): Promise<void>
  online: boolean; realtime: boolean; queue: QueuedSale[]
  onLive(f: (e: LiveEvent) => void): () => void
  toast(text: string, opts?: { undo?: () => void; tone?: 'ok' | 'bad' }): void; toasts: Toast[]; dismiss(id: number): void
  locked: boolean; lock(): void; unlock(): void
}
const C = createContext<Ctx | null>(null)
export const useApp = () => { const c = useContext(C); if (!c) throw new Error('useApp outside provider'); return c }

export function AppProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>('loading')
  const [email, setEmail] = useState<string | null>(null)
  const [me, setMe] = useState<StaffProfile | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [realtime, setRealtime] = useState(false)
  const [queue, setQueue] = useState<QueuedSale[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])
  const [locked, setLocked] = useState(false)
  const liveSubs = useRef(new Set<(e: LiveEvent) => void>())

  const refreshMe = useCallback(async () => {
    try {
      const em = await api.currentEmail(); setEmail(em)
      if (!em) { setMe(null); setAuth('signed-out'); return }
      const p = await api.profile()
      if (!p || !p.active) { setMe(null); setAuth('waiting'); return }
      setMe(p); setAuth('ready')
    } catch { setAuth(a => (a === 'loading' ? 'signed-out' : a)) }
  }, [])
  const refreshSettings = useCallback(async () => { try { setSettings(await api.settings()) } catch { /* keep last */ } }, [])

  useEffect(() => { void refreshMe(); return api.onAuthChange(() => { void refreshMe() }) }, [refreshMe])
  useEffect(() => { if (auth === 'ready') void refreshSettings() }, [auth, refreshSettings])

  // realtime: one channel for the whole app, fanned out to screens
  useEffect(() => {
    if (auth !== 'ready') return
    return api.subscribe(e => { liveSubs.current.forEach(f => f(e)) }, setRealtime)
  }, [auth])
  const onLive = useCallback((f: (e: LiveEvent) => void) => { liveSubs.current.add(f); return () => { liveSubs.current.delete(f) } }, [])

  // offline queue: sync on reconnect and every 30 s
  useEffect(() => {
    const load = () => { void queuedSales().then(setQueue) }
    load(); const off = onQueueChange(load)
    const up = () => { setOnline(true); if (auth === 'ready') void flushQueue(api) }
    const down = () => setOnline(false)
    addEventListener('online', up); addEventListener('offline', down)
    const t = setInterval(() => { if (navigator.onLine && auth === 'ready') void flushQueue(api) }, 30000)
    if (navigator.onLine && auth === 'ready') void flushQueue(api)
    return () => { off(); removeEventListener('online', up); removeEventListener('offline', down); clearInterval(t) }
  }, [auth])

  const toast = useCallback((text: string, opts: { undo?: () => void; tone?: 'ok' | 'bad' } = {}) => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t.slice(-3), { id, text, ...opts }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), opts.undo ? 6000 : 3800)
  }, [])
  const dismiss = useCallback((id: number) => setToasts(t => t.filter(x => x.id !== id)), [])

  // counter screen auto-locks after 5 minutes without input
  useEffect(() => {
    if (auth !== 'ready') return
    let t = 0
    const reset = () => { clearTimeout(t); t = window.setTimeout(() => setLocked(true), 5 * 60 * 1000) }
    const ev = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    ev.forEach(e => addEventListener(e, reset, { passive: true })); reset()
    return () => { clearTimeout(t); ev.forEach(e => removeEventListener(e, reset)) }
  }, [auth])

  const value = useMemo<Ctx>(() => ({ auth, email, me, settings, can: perms(me?.role), refreshMe, refreshSettings, online, realtime, queue, onLive, toast, toasts, dismiss,
    locked, lock: () => setLocked(true), unlock: () => setLocked(false) }), [auth, email, me, settings, refreshMe, refreshSettings, online, realtime, queue, onLive, toast, toasts, dismiss, locked])
  return <C.Provider value={value}>{children}</C.Provider>
}

/** run an async loader, re-run on demand; tracks loading and error */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const seq = useRef(0)
  const run = useCallback(async () => {
    const s = ++seq.current; setLoading(true)
    try { const d = await fn(); if (s === seq.current) { setData(d); setError(null) } }
    catch (e) { if (s === seq.current) setError(e instanceof Error ? e.message : String(e)) }
    finally { if (s === seq.current) setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { void run() }, [run])
  return { data, setData, error, loading, reload: run }
}
