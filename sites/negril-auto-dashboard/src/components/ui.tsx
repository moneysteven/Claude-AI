import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useApp } from '../lib/store'
import { jmd } from '../lib/format'
import { IX } from './icons'

export const EASE = [0.22, 1, 0.36, 1] as const
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** money and counts roll up from the previous value over 600 ms */
export function CountUp({ value, money = false, className = '' }: { value: number; money?: boolean; className?: string }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current, end = value
    if (start === end || reducedMotion()) { from.current = end; setShown(end); return }
    let raf = 0; const t0 = performance.now()
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 4); setShown(start + (end - start) * e); if (k < 1) raf = requestAnimationFrame(tick); else from.current = end }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); from.current = end }
  }, [value])
  return <span className={`num ${className}`}>{money ? jmd(shown) : Math.round(shown).toLocaleString('en-US')}</span>
}

export function Tile({ label, children, hint, tone, pulseKey, onClick, span = 'col-span-6 lg:col-span-4 xl:col-span-3', index = 0 }:
  { label: string; children: ReactNode; hint?: ReactNode; tone?: 'warn' | 'bad'; pulseKey?: number; onClick?: () => void; span?: string; index?: number }) {  // spans follow lg (content width), since the sidebar takes 240px from md up
  const [pulse, setPulse] = useState(false)
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } if (pulseKey) { setPulse(true); const t = setTimeout(() => setPulse(false), 950); return () => clearTimeout(t) } }, [pulseKey])
  const Comp = onClick ? motion.button : motion.div
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32, ease: EASE, delay: Math.min(index, 5) * .04 }}
      className={`card ${span} p-4 sm:p-5 text-left ${onClick ? 'cursor-pointer hover:border-white/15 hover:bg-white/[.04] transition-colors' : ''} ${pulse ? 'pulse-ring' : ''}`}>
      <div className="text-[.68rem] font-extrabold tracking-[.16em] uppercase text-muted">{label}</div>
      <div className={`mt-2 display text-[1.35rem] sm:text-[1.6rem] xl:text-[1.75rem] whitespace-nowrap ${tone === 'warn' ? 'text-amber' : tone === 'bad' ? 'text-brand-hi' : ''}`}>{children}</div>
      {hint && <div className="mt-1.5 text-[.8rem] text-muted">{hint}</div>}
    </Comp>
  )
}

/** tachometer-style progress ring, used instead of full-screen spinners */
export function Tacho({ size = 28, label = 'Loading' }: { size?: number; label?: string }) {
  return (
    <span role="status" aria-label={label} className="inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <path d="M8 30a15 15 0 1 1 24 0" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3.5" strokeLinecap="round" />
        <g className="tacho"><path d="M20 20 20 8" stroke="#D21F26" strokeWidth="3" strokeLinecap="round" /></g>
        <circle cx="20" cy="20" r="2.6" fill="#F4F4F2" />
      </svg>
    </span>
  )
}

/** mount heavy children (charts) only once they scroll near the screen, so they never slow the first paint */
export function WhenVisible({ children, height }: { children: ReactNode; height: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el || seen) return
    // wait a beat after the numbers have painted, then for an idle moment, so the chart library never delays the headline figures
    let idle = 0, wait = 0
    const hasIdle = typeof requestIdleCallback === 'function'
    const later = (f: () => void) => { wait = window.setTimeout(() => { idle = hasIdle ? requestIdleCallback(f, { timeout: 2000 }) : window.setTimeout(f, 0) }, 700) }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); later(() => setSeen(true)) } }, { rootMargin: '80px' })
    io.observe(el); return () => { io.disconnect(); clearTimeout(wait); if (hasIdle) cancelIdleCallback(idle); else clearTimeout(idle) }
  }, [seen])
  return <div ref={ref} style={{ minHeight: height }}>{seen ? children : <div className="skeleton" style={{ height }} aria-hidden="true" />}</div>
}

export const Skeleton = ({ className = '' }: { className?: string }) => <div className={`skeleton ${className}`} aria-hidden="true" />

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card p-8 text-center grid gap-3 justify-items-center">
      <div className="display text-lg">{title}</div>
      {children && <p className="text-muted max-w-md">{children}</p>}
      {action}
    </div>
  )
}

export function ErrorNote({ error, retry }: { error: string; retry?: () => void }) {
  return (
    <div className="card p-4 flex flex-wrap items-center gap-3 border-brand/40" role="alert">
      <span className="badge badge-bad">Problem</span><span className="text-sm text-muted flex-1 min-w-0">{error}</span>
      {retry && <button className="btn btn-ghost btn-sm" onClick={retry}>Try again</button>}
    </div>
  )
}

export function PageHeader({ title, crumbs = [], action, children }: { title: string; crumbs?: string[]; action?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-x-6 gap-y-3 mb-6">
      <div className="min-w-0 flex-1">
        <nav aria-label="Breadcrumb" className="text-[.72rem] text-faint font-semibold tracking-wide mb-1.5">
          <ol className="flex flex-wrap gap-1.5"><li>Negril Auto</li>{crumbs.map(c => <li key={c} className="flex gap-1.5"><span aria-hidden="true">/</span>{c}</li>)}<li className="flex gap-1.5 text-muted"><span aria-hidden="true">/</span>{title}</li></ol>
        </nav>
        <h1 className="display text-[1.45rem] sm:text-[2.1rem] break-words">{title}</h1>
        {children}
      </div>
      {action && <div className="flex gap-2 flex-wrap">{action}</div>}
    </header>
  )
}

/** dialog sheet: scale and fade, focus trapped, Esc closes */
export function Sheet({ open, onClose, title, children, wide = false, labelledBy }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef<Element | null>(null)
  useEffect(() => {
    if (!open) return
    last.current = document.activeElement
    const el = ref.current
    const f = () => Array.from(el?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])') || []).filter(x => x.offsetParent !== null)
    setTimeout(() => (el?.querySelector<HTMLElement>('[data-autofocus]') || f()[0])?.focus(), 30)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      if (e.key === 'Tab') { const list = f(); if (!list.length) return; const a = list[0], z = list[list.length - 1]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } }
    }
    document.addEventListener('keydown', key, true)
    return () => { document.removeEventListener('keydown', key, true); (last.current as HTMLElement | null)?.focus?.() }
  }, [open, onClose])
  const id = labelledBy || `sheet-${title.replace(/\W+/g, '-').toLowerCase()}`
  // portalled to <body> so a sheet opened from inside another panel is never trapped by that panel's blur or transform
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center p-0 sm:p-4">
          <motion.div className="absolute inset-0 bg-black/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .18 }} onClick={onClose} />
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} initial={{ opacity: 0, scale: .96, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .98 }}
            transition={{ duration: .22, ease: EASE }} className={`relative w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92svh] flex flex-col overflow-hidden glass rounded-t-[28px] rounded-b-none sm:rounded-[28px]`}>
            <div className="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 safe-b">
              <div className="sm:hidden mx-auto -mt-2 mb-3 w-10 h-[5px] rounded-full bg-white/25" aria-hidden="true" />
              <div className="flex items-start gap-3 mb-4"><h2 id={id} className="display text-xl flex-1">{title}</h2>
                <button className="btn btn-quiet w-11 px-0" onClick={onClose} aria-label="Close"><IX /></button></div>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>, document.body)
}

export function Toasts() {
  const { toasts, dismiss } = useApp()
  return (
    <div className="fixed z-[70] bottom-[calc(92px+env(safe-area-inset-bottom,0px))] md:bottom-6 left-1/2 -translate-x-1/2 grid gap-2 w-[min(92vw,420px)]" aria-live="polite">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: .2, ease: EASE }}
            className={`glass !rounded-[20px] px-4 py-3 flex items-center gap-3 ${t.tone === 'bad' ? 'border-brand/50' : ''}`}>
            <span className={`w-2 h-2 rounded-full ${t.tone === 'bad' ? 'bg-brand' : 'bg-ok'}`} aria-hidden="true" />
            <span className="text-sm flex-1">{t.text}</span>
            {t.undo && <button className="btn btn-quiet btn-sm" onClick={() => { t.undo?.(); dismiss(t.id) }}>Undo</button>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export const StockBadge = ({ qty, reorder }: { qty: number; reorder: number }) =>
  qty <= 0 ? <span className="badge badge-bad">Out</span> : qty <= reorder ? <span className="badge badge-warn">Low · {qty}</span> : <span className="badge badge-ok">In stock · {qty}</span>
