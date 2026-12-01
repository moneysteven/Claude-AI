import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useApp } from '../lib/store'
import { jmd } from '../lib/format'
import { IArrowUpRight, IX } from './icons'

export const EASE = [0.22, 1, 0.36, 1] as const
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** money and counts roll up from the previous value over 600 ms */
export function CountUp({ value, money = false, className = '' }: { value: number; money?: boolean; className?: string }) {  // proportional figures: these stand alone, they don't sit in columns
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
  if (!money) return <span className={className}>{Math.round(shown).toLocaleString('en-US')}</span>
  const m = jmd(shown), dot = m.lastIndexOf('.')
  return <span className={className}>{dot > 0 ? <>{m.slice(0, dot)}<span className="opacity-40">{m.slice(dot)}</span></> : m}</span>
}

export function Tile({ label, children, hint, tone, pulseKey, onClick, icon, span = 'col-span-6 lg:col-span-4 xl:col-span-3', index = 0 }:
  { label: string; children: ReactNode; hint?: ReactNode; tone?: 'warn' | 'bad'; pulseKey?: number; onClick?: () => void; icon?: ReactNode; span?: string; index?: number }) {  // spans follow lg (content width), since the sidebar takes 240px from md up
  const [pulse, setPulse] = useState(false)
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } if (pulseKey) { setPulse(true); const t = setTimeout(() => setPulse(false), 950); return () => clearTimeout(t) } }, [pulseKey])
  const Comp = onClick ? motion.button : motion.div
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .36, ease: EASE, delay: Math.min(index, 6) * .045 }}
      className={`group card ${span} p-4 sm:p-5 text-left flex flex-col min-h-[124px] ${onClick ? 'cursor-pointer transition-colors hover:border-white/[.14]' : ''} ${pulse ? 'pulse-ring' : ''}`}>
      {(icon || onClick) && <span className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-8 h-8 rounded-[10px] grid place-items-center bg-white/[.04] text-faint ring-1 ring-inset ring-white/[.06] transition-colors group-hover:text-text" aria-hidden="true">
        {onClick ? <IArrowUpRight width={16} height={16} className="transition-transform duration-200 group-hover:translate-x-px group-hover:-translate-y-px" /> : icon}</span>}
      <div className="text-[.8125rem] font-medium text-muted pr-10">{label}</div>
      <div className={`mt-auto pt-4 display text-[1.75rem] sm:text-[2rem] whitespace-nowrap ${tone === 'warn' ? 'text-amber' : tone === 'bad' ? 'text-brand-hi' : ''}`}>{children}</div>
      {hint && <div className="mt-1.5 text-[.8rem] text-faint">{hint}</div>}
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
    <header className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-x-6 gap-y-4 mb-7 sm:mb-8">
      <div className="min-w-0 flex-1">
        <nav aria-label="Breadcrumb" className="text-[.78rem] text-faint font-medium mb-2">
          <ol className="flex flex-wrap gap-1.5"><li>Negril Auto</li>{crumbs.map(c => <li key={c} className="flex gap-1.5"><span aria-hidden="true">/</span>{c}</li>)}<li className="flex gap-1.5 text-muted"><span aria-hidden="true">/</span>{title}</li></ol>
        </nav>
        <h1 className="display text-[2rem] sm:text-[2.75rem] tracking-[-.045em] break-words bg-gradient-to-b from-white from-40% to-white/60 bg-clip-text text-transparent pb-1">{title}</h1>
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

/** One whole split into parts (payment methods): a tall segmented bar, share printed inside when it fits, legend with amounts below.
 *  Colours follow the method, never its rank; validated for colour-blind separation on the dark surface. */
export const PAY_COLOR: Record<string, string> = { cash: '#E5484D', card_terminal: '#338CED', bank_transfer: '#D28E05', lynk: '#00A888', mixed: '#9887EF' }
const PAY_ORDER = ['cash', 'card_terminal', 'bank_transfer', 'lynk', 'mixed']
export function SegmentBar({ data, label }: { data: { key: string; label: string; value: number }[]; label: string }) {
  const rank = (k: string) => { const i = PAY_ORDER.indexOf(k); return i < 0 ? 99 : i }
  const rows = [...data].filter(d => d.value > 0).sort((a, b) => rank(a.key) - rank(b.key))
  const total = rows.reduce((a, d) => a + d.value, 0) || 1
  const pct = (v: number) => Math.round((v / total) * 100)
  return (
    <div>
      <div role="img" aria-label={`${label}: ${rows.map(d => `${d.label} ${jmd(d.value)} (${pct(d.value)}%)`).join(', ')}`} className="flex h-7 gap-[2px]">
        {rows.map(d => <div key={d.key} title={`${d.label}: ${jmd(d.value)} (${pct(d.value)}%)`} style={{ flexGrow: d.value, flexBasis: 0, background: PAY_COLOR[d.key] || '#8A8A91' }}
          className={`min-w-[3px] rounded-[4px] flex items-center px-2 text-[.72rem] font-semibold whitespace-nowrap ${d.key === 'bank_transfer' ? 'text-[#0B0B0B]' : 'text-white'}`}>{pct(d.value) >= 14 ? `${pct(d.value)}%` : ''}</div>)}
      </div>
      <ul className="mt-4 grid gap-2 text-sm">{rows.map(d => <li key={d.key} className="flex items-center gap-2.5">
        <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: PAY_COLOR[d.key] || '#8A8A91' }} aria-hidden="true" />
        <span className="flex-1">{d.label}</span><span className="text-faint num">{pct(d.value)}%</span><span className="num w-28 text-right">{jmd(d.value)}</span></li>)}</ul>
    </div>
  )
}

/** Column chart for one series (today's sales by hour), plain HTML so the first screen never waits for a chart library.
 *  One colour, columns capped at 24px with 4px rounded tops on a hairline baseline, clean compact ticks, hover tooltip per column. */
const niceMax = (v: number) => { if (v <= 0) return 1000; const raw = v / 4, mag = 10 ** Math.floor(Math.log10(raw)), n = raw / mag; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag * 4 }
const compactNum = (v: number) => (v >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(Math.round(v)))
export function HourBars({ data, height = 230, label = 'Sales by hour' }: { data: { label: string; value: number }[]; height?: number; label?: string }) {
  const max = niceMax(Math.max(0, ...data.map(d => d.value))), ticks = [0, .25, .5, .75, 1].map(k => k * max)
  const animate = !reducedMotion()
  return (
    <div role="img" aria-label={`${label}: ${data.filter(d => d.value).map(d => `${d.label} ${jmd(d.value)}`).join(', ') || 'no sales yet'}`} className="relative select-none" style={{ height }}>
      <div className="absolute left-10 right-0 top-2 bottom-7">
        {ticks.map(t => <div key={t} className="absolute inset-x-0 border-t border-white/[.06]" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden="true">
          <span className="absolute -left-10 w-8 text-right -translate-y-1/2 text-[11px] text-faint num">{compactNum(t)}</span></div>)}
        <div className="absolute inset-0 flex items-end" aria-hidden="true">
          {data.map((d, i) => { const pct = (d.value / max) * 100
            return <div key={d.label} className="group relative flex-1 h-full flex items-end justify-center px-[3px]">
              <span className="absolute inset-x-0.5 inset-y-0 rounded-md bg-white/0 group-hover:bg-white/[.04] transition-colors" />
              <span className="relative w-full max-w-6 rounded-t-[4px] bg-[#E5484D] origin-bottom" style={{ height: `${pct}%`, animation: animate && d.value ? `grow .7s cubic-bezier(.22,1,.36,1) ${i * 35}ms both` : undefined }} />
              <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-xs bg-[#1a1b1e]/95 ring-1 ring-white/10 shadow-xl opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-[opacity,transform] duration-150"
                style={{ bottom: `calc(${pct}% + 8px)` }}><span className="text-muted">{d.label}</span> <span className="font-semibold">{jmd(d.value)}</span></span>
            </div> })}
        </div>
      </div>
      <div className="absolute left-10 right-0 bottom-0 h-5 flex" aria-hidden="true">{data.map((d, i) => <span key={d.label} className="flex-1 text-center text-[11px] text-faint">{i % 2 === 0 || data.length <= 8 ? d.label : ''}</span>)}</div>
    </div>
  )
}
